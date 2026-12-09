#include "signal-api.h"
#include "signal-analysis.h"
#include "signal-classification.h"
#include "acoustic-model.h"
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <filesystem>
#include <iomanip>
#include <locale>
#include <mutex>
#include <sstream>
#include <string>
#include <vector>

namespace {
using namespace acoustics;
constexpr int liveSize = 48;
constexpr uint32_t maxSamples = 24u * 60 * 60 * sampleRate; // Remain within RIFF limits.

int64_t wallTimeMs() {
  return std::chrono::duration_cast<std::chrono::milliseconds>(
    std::chrono::system_clock::now().time_since_epoch()).count();
}

void db(std::ostream &out, double power) {
  if (power > 0) out << 10 * std::log10(power);
  else out << "null";
}

std::ostringstream json() {
  std::ostringstream stream;
  stream.imbue(std::locale::classic());
  stream << std::setprecision(9);
  return stream;
}

char *copy(const std::string &value) {
  auto *result = static_cast<char *>(std::malloc(value.size() + 1));
  if (result) std::memcpy(result, value.c_str(), value.size() + 1);
  return result;
}

void wavHeader(std::ostream &out, uint32_t samples) {
  const auto number = [&](uint32_t value, int bytes) {
    for (int i = 0; i < bytes; i++) out.put(static_cast<char>(value >> (8 * i)));
  };
  out.seekp(0);
  out.write("RIFF", 4);
  number(36 + samples * 2, 4);
  out.write("WAVEfmt ", 8);
  number(16, 4);
  number(1, 2);
  number(1, 2);
  number(sampleRate, 4);
  number(sampleRate * 2, 4);
  number(2, 2);
  number(16, 2);
  out.write("data", 4);
  number(samples * 2, 4);
}

void spectrumJson(std::ostream &out, const std::array<uint8_t, bandCount> &spectrum) {
  out << '[';
  for (int band = 0; band < bandCount; band++) {
    if (band) out << ',';
    out << (int(spectrum[band]) + int(floorDb));
  }
  out << ']';
}

struct SilenceInterval {
  uint32_t first;
  uint32_t end;
};

void eventJson(std::ostream &out, const SilenceInterval &event) {
  out << "{\"category\":\"silence\",\"source\":\"rms-threshold\",\"start\":"
      << double(event.first) / sampleRate << ",\"duration\":" << double(event.end - event.first) / sampleRate
      << ",\"confidence\":null}";
}

struct Index {
  std::ifstream stream;
  int size = 0;
  double duration = 0;

  explicit Index(const std::string &folder) :
    stream(folder + "/frames.bin", std::ios::binary | std::ios::ate) {
    if (!stream) return;
    const auto bytes = stream.tellg();
    if (bytes <= 0 || bytes % sizeof(Frame) != 0) return;
    size = int(bytes / sizeof(Frame));
    Frame last;
    if (read(size - 1, last)) duration = (size - 1) * windowSeconds + double(last.count) / sampleRate;
    seek(0);
  }

  void seek(int position) { stream.seekg(std::streamoff(position) * sizeof(Frame)); }
  bool next(Frame &frame) { return bool(stream.read(reinterpret_cast<char *>(&frame), sizeof(Frame))); }
  bool read(int position, Frame &frame) {
    seek(position);
    return next(frame);
  }
};

using LevelHistogram = std::array<int, 101>;

void countLevel(LevelHistogram &histogram, double power) {
  const double level = power > 0 ? 10 * std::log10(power) : floorDb;
  histogram[size_t(std::lround(std::clamp(level, floorDb, 0.0) - floorDb))]++;
}

double medianLevel(const LevelHistogram &histogram, int count) {
  int rank = (count - 1) / 2;
  for (size_t i = 0; i < histogram.size(); i++) {
    rank -= histogram[i];
    if (rank < 0) return floorDb + i;
  }
  return floorDb;
}

double peakPower(const Frame &frame) {
  const double amplitude = std::max(-frame.low, frame.high);
  return amplitude * amplitude;
}

bool writeNoisePeaks(std::ostream &out, Index &index) {
  constexpr double maxGap = 0.75;
  LevelHistogram rmsLevels{}, peakLevels{};
  Frame frame;
  for (int i = 0; i < index.size; i++) {
    if (!index.next(frame)) return false;
    countLevel(rmsLevels, frame.power);
    countLevel(peakLevels, peakPower(frame));
  }
  // Compare sustained sounds and short transients separately. The floors keep
  // tiny fluctuations in a nearly silent recording from producing markers.
  const double minRmsPower = std::pow(10.0, std::max(-55.0, medianLevel(rmsLevels, index.size) + 12.0) / 10.0);
  const double minPeakPower = std::pow(10.0, std::max(-45.0, medianLevel(peakLevels, index.size) + 15.0) / 10.0);
  index.seek(0);
  double start = 0, end = 0;
  bool first = true;
  const auto writePeak = [&] {
    if (!first) out << ',';
    first = false;
    out << "{\"start\":" << start << ",\"duration\":" << end - start << '}';
  };
  for (int i = 0; i < index.size; i++) {
    if (!index.next(frame)) return false;
    if (frame.power < minRmsPower && peakPower(frame) < minPeakPower) continue;
    const double position = i * windowSeconds;
    if (end == 0 || position - end > maxGap) {
      if (end > 0) writePeak();
      start = position;
    }
    end = position + double(frame.count) / sampleRate;
  }
  if (end > 0) writePeak();
  return true;
}

bool eventAt(const std::string &folder, uint32_t sample, SilenceInterval &event) {
  std::ifstream in(folder + "/silence.bin", std::ios::binary | std::ios::ate);
  if (!in) return false;
  int first = 0;
  int last = int(in.tellg() / std::streamoff(sizeof(event)));
  while (first < last) {
    const int middle = first + (last - first) / 2;
    in.seekg(std::streamoff(middle) * sizeof(event));
    if (!in.read(reinterpret_cast<char *>(&event), sizeof(event))) return false;
    if (sample < event.first) last = middle;
    else if (sample >= event.end) first = middle + 1;
    else return true;
  }
  return false;
}
}

struct SleepSignal {
  const std::string folder;
  std::ofstream wav, index, events;
  FFT fft;
  std::unique_ptr<AcousticModel> model;
  std::array<int16_t, windowSize> pending{};
  std::array<Frame, liveSize> history{};
  std::mutex liveMutex;
  int head = 0, historyCount = 0, pendingCount = 0, eventCount = 0;
  uint32_t written = 0, measured = 0, usable = 0, silence = 0, quietStart = 0;
  int64_t startedAt = wallTimeMs();
  double peak = 0, maxPower = 0, totalEnergy = 0, processingMs = 0;
  bool previousQuiet = false;

  explicit SleepSignal(const char *path) : folder(path),
    wav(folder + "/recording.wav", std::ios::binary),
    index(folder + "/frames.bin", std::ios::binary),
    events(folder + "/silence.bin", std::ios::binary) { wavHeader(wav, 0); }

  void closeInterval() {
    const SilenceInterval event{quietStart, measured};
    events.write(reinterpret_cast<const char *>(&event), sizeof(event));
  }

  void measure(int count) {
    auto started = std::chrono::steady_clock::now();
    Frame frame = fft.measure(pending.data(), count);
    index.write(reinterpret_cast<const char *>(&frame), sizeof(Frame));
    totalEnergy += double(frame.power) * count;
    peak = std::max(peak, double(std::max(-frame.low, frame.high)));
    maxPower = std::max(maxPower, double(frame.power));
    if (!frame.clipped) usable += count;
    const bool isQuiet = isRelativeSilence(frame);
    if (isQuiet) {
      silence += count;
      if (!previousQuiet) {
        eventCount++;
        quietStart = measured;
      }
    } else if (previousQuiet) closeInterval();
    previousQuiet = isQuiet;
    {
      std::lock_guard<std::mutex> lock(liveMutex);
      history[head] = frame;
      head = (head + 1) % liveSize;
      historyCount = std::min(historyCount + 1, liveSize);
      measured += count;
    }
    processingMs += std::chrono::duration<double, std::milli>(
      std::chrono::steady_clock::now() - started).count();
  }

  std::string summary(const char *reason, int64_t endedAt) const {
    auto out = json();
    out << "{\"duration\":" << double(measured) / sampleRate
        << ",\"startedAt\":" << startedAt
        << ",\"endedAt\":" << endedAt
        << ",\"analyzableDuration\":" << double(usable) / sampleRate
        << ",\"unusablePercent\":" << (measured ? 100.0 * (measured - usable) / measured : 0)
        << ",\"meanDbfs\":";
    db(out, measured ? totalEnergy / measured : 0);
    out << ",\"maxDbfs\":";
    db(out, maxPower);
    out << ",\"peakDbfs\":";
    db(out, peak * peak);
    out << ",\"silenceDuration\":" << double(silence) / sampleRate
        << ",\"silenceCount\":" << eventCount
        << ",\"processingMs\":" << processingMs
        << ',';
    if (model) model->summary(out);
    else out << "\"modelStatus\":\"unavailable\",\"snoringCount\":null,\"snoringDuration\":null,\"breathingRate\":null";
    out << ",\"reason\":\"";
    const std::string stop(reason);
    if (stop == "stopped" || stop == "interrupted" || stop == "limit" || stop == "error") out << stop;
    else out << "error";
    out << "\"}";
    return out.str();
  }
};

SleepSignal *sleep_signal_open(const char *folder) {
  auto *signal = new SleepSignal(folder);
  if (signal->wav && signal->index && signal->events) return signal;
  delete signal;
  return nullptr;
}

SleepSignal *sleep_signal_open_model(const char *folder, const uint8_t *model, size_t size) {
  std::unique_ptr<SleepSignal> signal(sleep_signal_open(folder));
  if (!signal) return nullptr;
  try { signal->model = std::make_unique<AcousticModel>(folder, model, size); }
  catch (...) { return nullptr; }
  return signal.release();
}

SleepSignal *sleep_signal_open_model_file(const char *folder, const char *path) {
  if (!path) return sleep_signal_open_model(folder, nullptr, 0);
  std::ifstream input(path, std::ios::binary | std::ios::ate);
  if (!input || input.tellg() <= 0 || input.tellg() > 16 * 1024 * 1024) return sleep_signal_open_model(folder, nullptr, 0);
  std::vector<uint8_t> bytes(size_t(input.tellg()));
  input.seekg(0);
  if (!input.read(reinterpret_cast<char *>(bytes.data()), bytes.size())) return sleep_signal_open_model(folder, nullptr, 0);
  return sleep_signal_open_model(folder, bytes.data(), bytes.size());
}

int sleep_signal_add(SleepSignal *signal, const int16_t *samples, int count) {
  const int accepted = std::min<uint32_t>(count, maxSamples - signal->written);
  if (!signal->written && accepted > 0) signal->startedAt = wallTimeMs() - 1000LL * accepted / sampleRate;
  signal->wav.write(reinterpret_cast<const char *>(samples), accepted * sizeof(int16_t));
  if (!signal->wav) return -1;
  signal->written += accepted;
  if (signal->model) signal->model->add(samples, accepted);
  int offset = 0;
  while (offset < accepted) {
    const int size = std::min(accepted - offset, windowSize - signal->pendingCount);
    std::copy_n(samples + offset, size, signal->pending.data() + signal->pendingCount);
    offset += size;
    signal->pendingCount += size;
    if (signal->pendingCount == windowSize) {
      signal->measure(windowSize);
      signal->pendingCount = 0;
    }
  }
  if (!signal->index || !signal->events) return -1;
  return signal->written == maxSamples ? 1 : 0;
}

char *sleep_signal_live(SleepSignal *signal) {
  auto out = json();
  std::lock_guard<std::mutex> lock(signal->liveMutex);
  out << "{\"duration\":" << double(signal->measured) / sampleRate << ",\"wave\":[";
  Frame last;
  for (int i = 0; i < signal->historyCount; i++) {
    if (i) out << ',';
    last = signal->history[(signal->head - signal->historyCount + i + liveSize) % liveSize];
    out << '[' << last.low << ',' << last.high << ']';
  }
  out << "],\"dbfs\":";
  db(out, last.power);
  out << ",\"rms\":" << std::sqrt(last.power) << ",\"dominantHz\":" << last.dominantHz;
  if (signal->model) signal->model->live(out);
  out << '}';
  return copy(out.str());
}

int sleep_signal_finish(SleepSignal *signal, const char *reason) {
  const auto endedAt = wallTimeMs();
  if (signal->model) signal->model->finish();
  if (signal->pendingCount) signal->measure(signal->pendingCount);
  if (signal->previousQuiet) signal->closeInterval();
  wavHeader(signal->wav, signal->written);
  signal->wav.close();
  signal->index.close();
  signal->events.close();
  if (!signal->wav || !signal->index || !signal->events) return 0;
  const std::string temporary = signal->folder + "/summary.tmp";
  std::ofstream out(temporary, std::ios::binary);
  out << signal->summary(reason, endedAt);
  out.close();
  return out.good() && std::rename(temporary.c_str(), (signal->folder + "/summary.json").c_str()) == 0;
}

void sleep_signal_close(SleepSignal *signal) { delete signal; }
void sleep_signal_free(char *result) { std::free(result); }

char *sleep_signal_summary(const char *folder) {
  std::ifstream in(std::string(folder) + "/summary.json", std::ios::binary);
  if (!in) return copy("null");
  auto out = json();
  out << in.rdbuf();
  return copy(out.str());
}

char *sleep_signal_timeline(const char *folder) {
  Index index(folder);
  if (index.duration <= 0) return nullptr;
  auto out = json();
  out << "{\"peaks\":[";
  if (!writeNoisePeaks(out, index)) return nullptr;
  out << "],\"events\":[";
  bool first = true;
  AnalysisIndex(folder).exportData(out, first);
  out << "]}";
  return copy(out.str());
}

char *sleep_signal_view(const char *folder, double start, double end, int columns) {
  Index index(folder);
  AnalysisIndex analysis(folder);
  auto out = json();
  out << '[';
  if (index.duration > 0 && std::isfinite(start) && std::isfinite(end) && end > start) {
    start = std::clamp(start, 0.0, index.duration);
    end = std::clamp(end, start, index.duration);
    const int first = std::min(index.size, int(std::floor(start / windowSeconds)));
    const int last = std::min(index.size, int(std::ceil(end / windowSeconds)));
    columns = std::clamp(columns, 1, 120);
    int current = first;
    index.seek(first);
    Frame frame;
    for (int column = 0; column < columns; column++) {
      const int until = first + (last - first) * (column + 1) / columns;
      if (column) out << ',';
      if (until == current) {
        out << "null";
        continue;
      }
      float low = 1, high = -1;
      int count = 0, clipped = 0, quietSamples = 0;
      double energy = 0;
      std::array<uint8_t, bandCount> spectrum{};
      for (; current < until && index.next(frame); current++) {
        low = std::min(low, frame.low);
        high = std::max(high, frame.high);
        energy += double(frame.power) * frame.count;
        count += frame.count;
        clipped += frame.clipped;
        if (isRelativeSilence(frame)) quietSamples += frame.count;
        for (int band = 0; band < bandCount; band++) {
          spectrum[band] = std::max(spectrum[band], frame.spectrum[band]);
        }
      }
      if (!count) {
        out << "null";
        continue;
      }
      out << "{\"low\":" << low << ",\"high\":" << high << ",\"dbfs\":";
      db(out, energy / count);
      out << ",\"silenceFraction\":" << double(quietSamples) / count
          << ",\"clippedFraction\":" << double(clipped) / count << ",\"spectrum\":";
      spectrumJson(out, spectrum);
      analysis.column(out, start + (end - start) * column / columns,
                      start + (end - start) * (column + 1) / columns);
      out << '}';
    }
  }
  out << ']';
  return copy(out.str());
}

char *sleep_signal_inspect(const char *folder, double position) {
  Index index(folder);
  if (!index.size || !std::isfinite(position)) return copy("{\"event\":null,\"frame\":null}");
  const int at = std::clamp(int(std::clamp(position, 0.0, index.duration) / windowSeconds), 0, index.size - 1);
  Frame frame;
  if (!index.read(at, frame)) return copy("{\"event\":null,\"frame\":null}");
  auto out = json();
  out << "{\"frame\":{\"start\":" << at * windowSeconds << ",\"rms\":" << std::sqrt(frame.power)
      << ",\"dominantHz\":" << frame.dominantHz << ",\"peak\":" << std::max(-frame.low, frame.high)
      << ",\"clippedSamples\":" << frame.clipped << "},\"event\":";
  SilenceInterval event;
  if (isRelativeSilence(frame) && eventAt(folder, uint32_t(at) * windowSize, event)) eventJson(out, event);
  else out << "null";
  AnalysisIndex analysis(folder);
  analysis.inspection(out, std::clamp(position, 0.0, std::nextafter(index.duration, 0.0)));
  out << '}';
  return copy(out.str());
}

int sleep_signal_export(const char *folder, const char *destination) {
  const std::string source(folder);
  std::ifstream summary(source + "/summary.json", std::ios::binary);
  std::ifstream events(source + "/silence.bin", std::ios::binary);
  Index index(source);
  if (!summary || !index.stream || !events) return 0;
  std::ofstream out(destination, std::ios::binary);
  out.imbue(std::locale::classic());
  out << std::setprecision(9)
      << "{\"schemaVersion\":2,\"sampleRateHz\":16000,\"channels\":1,\"pcmBits\":16,"
      << "\"windowSamples\":1024,\"fft\":\"hann peak amplitude, DC excluded\","
      << "\"spectrumBandHz\":250,\"spectrumFloorDbfs\":-100,\"silenceThresholdDbfs\":-55,"
      << "\"unusableRule\":\"window with at least one full-scale PCM sample\","
      << "\"analysisConfiguration\":{\"classifier\":\"YAMNet\",\"modelWindowSamples\":15600,\"modelHopSamples\":7680,"
      << "\"respirationWindowSeconds\":30.72,\"bandHz\":[150,1800],\"snr\":\"10log10((targetP75-backgroundP20)/backgroundP20)\"},"
      << "\"sleepProbability\":null,\"summary\":" << summary.rdbuf() << ",\"frames\":[";
  Frame frame;
  for (int i = 0; i < index.size; i++) {
    if (!index.next(frame)) return 0;
    if (i) out << ',';
    out << "{\"start\":" << i * windowSeconds << ",\"samples\":" << frame.count
        << ",\"min\":" << frame.low << ",\"max\":" << frame.high
        << ",\"peak\":" << std::max(-frame.low, frame.high) << ",\"rms\":" << std::sqrt(frame.power)
        << ",\"dbfs\":";
    db(out, frame.power);
    out << ",\"dominantHz\":";
    if (frame.dominantHz > 0) out << frame.dominantHz;
    else out << "null";
    out << ",\"clippedSamples\":" << frame.clipped << ",\"spectrumDbfs\":";
    spectrumJson(out, frame.spectrum);
    out << '}';
  }
  out << "],\"events\":[";
  SilenceInterval event;
  bool first = true;
  while (events.read(reinterpret_cast<char *>(&event), sizeof(event))) {
    if (!first) out << ',';
    eventJson(out, event);
    first = false;
  }
  AnalysisIndex analysis(source);
  analysis.exportData(out, first);
  out << ']';
  analysis.exportMetrics(out);
  out << '}';
  out.close();
  return out.good();
}

char *sleep_signal_prepare_export(const char *folder) {
  const auto directory = std::filesystem::path(folder) / "export";
  std::error_code error;
  std::filesystem::create_directories(directory, error);
  if (error) return nullptr;

  const auto result = (directory / "goododo-acoustique.json").string();
  const auto temporary = result + ".tmp";
  const bool written = sleep_signal_export(folder, temporary.c_str());
  if (written) std::filesystem::rename(temporary, result, error);
  if (!written || error) {
    std::remove(temporary.c_str());
    return nullptr;
  }
  return copy(result);
}
