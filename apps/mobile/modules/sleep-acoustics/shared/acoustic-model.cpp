#include "acoustic-model.h"
#include "respiration.h"
#include "signal-analysis.h"
#include "yamnet.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <fstream>
#include <mutex>
#include <thread>
#include <vector>

namespace acoustics {
namespace {
constexpr const char *names[] = {"breathing", "snoring", "cough", "speech", "environment"};
constexpr int categories = sizeof(names) / sizeof(*names);
constexpr float thresholds[] = {0.25f, 0.30f, 0.35f, 0.35f, 0.35f};
constexpr int centeredOffset = (yamnetSamples - yamnetHop) / 2;
constexpr unsigned usableMask = 1u << categories;
constexpr unsigned evaluatedMask = 1u << (categories + 1);

struct Event { uint32_t first = 0, end = 0; float score = 0; };
struct ModelHop { uint32_t first = 0, end = 0; std::array<float, categories> scores{}; uint32_t usable = 0; };
struct Metric { uint32_t first = 0, end = 0; float bpm = 0, snr = 0, periodicity = 0; uint32_t hasSnr = 0; };
struct Window { std::array<int16_t, yamnetSamples> samples{}; uint32_t first = 0; };

std::string eventFile(const std::string &folder, int category) {
  return folder + "/yamnet-" + names[category] + ".bin";
}

template<typename T> void write(std::ostream &out, const T &value) {
  out.write(reinterpret_cast<const char *>(&value), sizeof(T));
}

std::array<float, categories> scoresFor(const std::array<float, yamnetClasses> &raw) {
  float speech = 0, environment = 0;
  for (int i : {0, 1, 2, 3, 12}) speech = std::max(speech, raw[i]);
  // Explicit AudioSet groups for natural sounds, vehicles and household sources.
  for (int i = 273; i <= 419; i++) environment = std::max(environment, raw[i]);
  return {raw[36], raw[38], raw[42], speech, environment};
}

void eventJson(std::ostream &out, const Event &event, int category) {
  out << "{\"category\":\"" << names[category] << "\",\"source\":\"yamnet\",\"start\":"
      << double(event.first) / sampleRate << ",\"duration\":" << double(event.end - event.first) / sampleRate
      << ",\"confidence\":" << event.score << '}';
}

void nullable(std::ostream &out, double value, bool available) {
  if (available) out << value;
  else out << "null";
}

void metricJson(std::ostream &out, const Metric &metric) {
  out << "\"breathingRate\":";
  nullable(out, metric.bpm, metric.bpm > 0);
  out << ",\"breathingRegularity\":";
  nullable(out, metric.periodicity, metric.bpm > 0);
  out << ",\"signalToNoiseDb\":";
  nullable(out, metric.snr, metric.hasSnr);
}

template<typename T> class FileIndex {
  std::ifstream in;
  int count = 0;
public:
  void open(const std::string &path) {
    in.open(path, std::ios::binary | std::ios::ate);
    if (in) count = static_cast<int>(in.tellg() / std::streamoff(sizeof(T)));
  }
  bool read(int index, T &entry) {
    if (index >= count) return false;
    in.seekg(std::streamoff(index) * sizeof(T));
    return bool(in.read(reinterpret_cast<char *>(&entry), sizeof(T)));
  }
  int firstAfter(uint32_t sample) {
    int lo = 0, hi = count;
    T entry;
    while (lo < hi) {
      const int mid = lo + (hi - lo) / 2;
      if (!read(mid, entry)) return count;
      if (entry.end <= sample) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  bool at(uint32_t sample, T &entry) {
    return read(firstAfter(sample), entry) && entry.first <= sample;
  }
};
}

struct AcousticModel::Impl {
  std::mutex mutex;
  std::condition_variable changed;
  bool finished = false;
  std::atomic<bool> failed{false};
  std::atomic<unsigned> liveMask{0};
  uint32_t captured = 0;
  uint32_t covered = 0;
  unsigned dropped = 0;
  double processingMs = 0;
  std::array<int16_t, yamnetSamples> ring{};
  std::array<Window, 6> queue{};
  unsigned head = 0, queued = 0;
  std::array<std::ofstream, categories> eventFiles;
  std::ofstream hopsFile, metricsFile;
  std::array<Event, categories> active{};
  std::array<unsigned, categories> counts{};
  std::array<uint32_t, categories> durations{};
  RespiratoryBand band;
  std::array<BreathingHop, respirationHops> segment{};
  uint32_t segmentStart = 0, nextSample = 0;
  unsigned segmentCount = 0, rateCount = 0, snrCount = 0;
  double rateTotal = 0, snrPower = 0, regularityTotal = 0;
  std::thread worker;

  Impl(const std::string &folder, const uint8_t *model, size_t size) :
    hopsFile(folder + "/yamnet-hops.bin", std::ios::binary),
    metricsFile(folder + "/respiratory.bin", std::ios::binary) {
    for (int i = 0; i < categories; i++) eventFiles[i].open(eventFile(folder, i), std::ios::binary);
    failed = !hopsFile || !metricsFile ||
      std::any_of(eventFiles.begin(), eventFiles.end(), [](const auto &file) { return !file; });
    if (failed || !model || !size) {
      failed = true;
      return;
    }
    worker = std::thread([this, bytes = std::vector<uint8_t>(model, model + size)] {
      try { process(bytes); }
      catch (...) { failed = true; }
    });
  }
  ~Impl() { finish(); }

  void add(const int16_t *samples, int count) {
    if (failed) return;
    while (count > 0) {
      const uint32_t boundary = captured < yamnetSamples ? yamnetSamples :
        yamnetSamples + ((captured - yamnetSamples) / yamnetHop + 1) * yamnetHop;
      const auto offset = captured % yamnetSamples;
      const int take = std::min({count, int(yamnetSamples - offset), int(boundary - captured)});
      std::copy_n(samples, take, ring.begin() + offset);
      captured += take;
      samples += take;
      count -= take;
      if (captured != boundary) continue;
      {
        std::lock_guard<std::mutex> lock(mutex);
        if (queued == queue.size()) {
          head = (head + 1) % queue.size();
          queued--;
          dropped++;
        }
        auto &slot = queue[(head + queued++) % queue.size()];
        const auto cursor = captured % yamnetSamples;
        const auto split = std::copy(ring.begin() + cursor, ring.end(), slot.samples.begin());
        std::copy(ring.begin(), ring.begin() + cursor, split);
        slot.first = captured - yamnetSamples + centeredOffset;
      }
      changed.notify_one();
    }
  }

  void close(int category) {
    auto &event = active[category];
    if (event.end <= event.first) return;
    // Keep short coughs and speech; require two hops for the other categories.
    if (event.end - event.first >= yamnetHop * (category == 2 || category == 3 ? 1u : 2u)) {
      write(eventFiles[category], event);
      counts[category]++;
      durations[category] += event.end - event.first;
    }
    event = {};
  }

  void process(const std::vector<uint8_t> &model) {
    Yamnet yamnet(model.data(), model.size());
    if (!yamnet.ready()) { failed = true; return; }
    Window current;
    std::array<float, yamnetClasses> raw{};
    for (;;) {
      {
        std::unique_lock<std::mutex> lock(mutex);
        changed.wait(lock, [&] { return queued || finished; });
        if (!queued) break;
        current = queue[head];
        head = (head + 1) % queue.size();
        queued--;
      }
      const auto started = std::chrono::steady_clock::now();
      const bool clipped = std::any_of(current.samples.begin(), current.samples.end(),
        [](int16_t sample) { return sample == INT16_MAX || sample == INT16_MIN; });
      ModelHop hop{current.first, current.first + yamnetHop};
      if (!clipped) {
        if (!yamnet.run(current.samples, raw)) { failed = true; break; }
        hop.scores = scoresFor(raw);
        hop.usable = 1;
        covered += yamnetHop;
      }
      write(hopsFile, hop);
      unsigned candidateMask = evaluatedMask | (hop.usable ? usableMask : 0);
      for (int i = 0; i < categories; i++) {
        if (hop.usable && hop.scores[i] >= thresholds[i]) candidateMask |= 1u << i;
        if (active[i].end != hop.first || !hop.usable || hop.scores[i] < thresholds[i] * 0.75f) close(i);
        if (active[i].end > active[i].first || (hop.usable && hop.scores[i] >= thresholds[i])) {
          auto &event = active[i];
          if (!event.end) event.first = hop.first;
          event.end = hop.end;
          event.score = std::max(event.score, hop.scores[i]);
        }
      }
      liveMask = candidateMask;
      accumulate(hop, current);
      processingMs += std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - started).count();
      if (!hopsFile || !metricsFile ||
          std::any_of(eventFiles.begin(), eventFiles.end(), [](const auto &file) { return !file; })) {
        failed = true;
        break;
      }
    }
    for (int category = 0; category < categories; category++) close(category);
  }

  void accumulate(const ModelHop &hop, const Window &window) {
    if (hop.first != nextSample) {
      band.reset();
      segmentCount = 0;
    }
    nextSample = hop.end;
    if (!segmentCount) segmentStart = hop.first;
    const float breath = std::max(hop.scores[0], hop.scores[1]);
    const float competing = std::max({hop.scores[2], hop.scores[3], hop.scores[4]});
    const bool usable = hop.usable && competing < std::max(0.30f, breath);
    segment[segmentCount++] = {band.measure(window.samples), usable, breath >= 0.20f};
    if (segmentCount < segment.size()) return;
    const auto estimate = estimateRespiration(segment);
    const Metric metric{segmentStart, hop.end, estimate.bpm, estimate.snrDb, estimate.periodicity, estimate.hasSnr};
    write(metricsFile, metric);
    if (metric.bpm > 0) {
      rateCount++;
      rateTotal += metric.bpm;
      regularityTotal += metric.periodicity;
    }
    if (metric.hasSnr) {
      snrCount++;
      snrPower += std::pow(10, metric.snr / 10.0);
    }
    segmentCount = 0;
  }

  void finish() {
    {
      std::lock_guard<std::mutex> lock(mutex);
      if (finished) return;
      finished = true;
    }
    changed.notify_one();
    if (worker.joinable()) worker.join();
    if (hopsFile.is_open()) { hopsFile.close(); failed = failed || !hopsFile; }
    if (metricsFile.is_open()) { metricsFile.close(); failed = failed || !metricsFile; }
    for (auto &file : eventFiles) {
      if (file.is_open()) { file.close(); failed = failed || !file; }
    }
  }
};

AcousticModel::AcousticModel(const std::string &folder, const uint8_t *model, size_t size) :
  core(std::make_unique<Impl>(folder, model, size)) {}
AcousticModel::~AcousticModel() = default;
void AcousticModel::add(const int16_t *samples, int count) { core->add(samples, count); }
void AcousticModel::finish() { core->finish(); }

void AcousticModel::live(std::ostream &out) const {
  const unsigned mask = core->liveMask;
  const char *state = core->failed ? "error" : !(mask & evaluatedMask) ? "waiting" :
    !(mask & usableMask) ? "unusable" : (mask & (usableMask - 1)) ? "measured" : "no_events";
  out << ",\"modelStatus\":\"" << state << "\",\"modelCandidates\":[";
  bool comma = false;
  for (int i = 0; i < categories; i++) {
    if (!(mask & (1u << i))) continue;
    if (comma) out << ',';
    out << '"' << names[i] << '"';
    comma = true;
  }
  out << ']';
}

void AcousticModel::summary(std::ostream &out) const {
  const auto &s = *core;
  const bool detected = std::any_of(s.counts.begin(), s.counts.end(), [](unsigned count) { return count > 0; });
  const char *state = s.failed ? "error" : !s.covered ? "unusable" : detected ? "measured" : "no_events";
  out << "\"modelStatus\":\"" << state << "\",\"classifiedDuration\":" << double(s.covered) / sampleRate
      << ",\"droppedModelWindows\":" << s.dropped << ",\"modelProcessingMs\":" << s.processingMs << ",\"eventCounts\":{";
  for (int i = 0; i < categories; i++) {
    if (i) out << ',';
    out << '"' << names[i] << "\":";
    nullable(out, s.counts[i], s.covered > 0);
  }
  out << "},\"snoringCount\":";
  nullable(out, s.counts[1], s.covered > 0);
  out << ",\"snoringDuration\":";
  nullable(out, double(s.durations[1]) / sampleRate, s.covered > 0);
  out << ',';
  metricJson(out, Metric{0, 0, s.rateCount ? float(s.rateTotal / s.rateCount) : 0,
    s.snrCount ? float(10 * std::log10(s.snrPower / s.snrCount)) : 0,
    s.rateCount ? float(s.regularityTotal / s.rateCount) : 0, s.snrCount > 0});
}

struct AnalysisIndex::Impl {
  std::array<FileIndex<Event>, categories> events;
  FileIndex<ModelHop> hops;
  FileIndex<Metric> metrics;
  explicit Impl(const std::string &folder) {
    for (int i = 0; i < categories; i++) events[i].open(eventFile(folder, i));
    hops.open(folder + "/yamnet-hops.bin");
    metrics.open(folder + "/respiratory.bin");
  }
};

AnalysisIndex::AnalysisIndex(const std::string &folder) : core(std::make_unique<Impl>(folder)) {}
AnalysisIndex::~AnalysisIndex() = default;

void AnalysisIndex::column(std::ostream &out, double start, double end) {
  const auto first = uint32_t(std::max(0.0, start) * sampleRate);
  const auto last = uint32_t(std::max(0.0, end) * sampleRate);
  out << ",\"detected\":[";
  bool comma = false;
  for (int c = 0; c < categories; c++) {
    Event event;
    auto &index = core->events[c];
    if (!index.read(index.firstAfter(first), event) || event.first >= last) continue;
    if (comma) out << ',';
    out << '"' << names[c] << '"';
    comma = true;
  }
  Metric metric;
  double rate = 0, regularity = 0, snr = 0;
  uint32_t rateWeight = 0, snrWeight = 0;
  auto &metrics = core->metrics;
  for (int i = metrics.firstAfter(first); metrics.read(i, metric) && metric.first < last; i++) {
    const uint32_t overlap = std::min(last, metric.end) - std::max(first, metric.first);
    if (metric.bpm > 0) {
      rate += double(metric.bpm) * overlap;
      regularity += double(metric.periodicity) * overlap;
      rateWeight += overlap;
    }
    if (metric.hasSnr) {
      snr += std::pow(10, metric.snr / 10.0) * overlap;
      snrWeight += overlap;
    }
  }
  out << "],";
  metricJson(out, Metric{first, last, rateWeight ? float(rate / rateWeight) : 0,
    snrWeight ? float(10 * std::log10(snr / snrWeight)) : 0,
    rateWeight ? float(regularity / rateWeight) : 0, snrWeight > 0});
}

void AnalysisIndex::inspection(std::ostream &out, double position) {
  const auto sample = uint32_t(std::max(0.0, position) * sampleRate);
  ModelHop hop;
  const bool covered = core->hops.at(sample, hop) && hop.usable;
  out << ",\"modelUsable\":" << (covered ? "true" : "false") << ",\"detectedEvents\":[";
  bool comma = false;
  for (int c = 0; c < categories; c++) {
    Event event;
    if (!core->events[c].at(sample, event)) continue;
    if (comma) out << ',';
    eventJson(out, event, c);
    comma = true;
  }
  Metric metric;
  if (!core->metrics.at(sample, metric)) metric = {};
  out << "],";
  metricJson(out, metric);
}

void AnalysisIndex::exportData(std::ostream &out, bool &firstEvent) {
  std::array<Event, categories> event{};
  std::array<int, categories> cursor{};
  std::array<bool, categories> available{};
  for (int i = 0; i < categories; i++) available[i] = core->events[i].read(0, event[i]);
  for (;;) {
    int first = -1;
    for (int i = 0; i < categories; i++) {
      if (available[i] && (first < 0 || event[i].first < event[first].first)) first = i;
    }
    if (first < 0) break;
    if (!firstEvent) out << ',';
    eventJson(out, event[first], first);
    firstEvent = false;
    available[first] = core->events[first].read(++cursor[first], event[first]);
  }
}

void AnalysisIndex::exportMetrics(std::ostream &out) {
  out << ",\"respirationWindows\":[";
  Metric metric;
  for (int i = 0; core->metrics.read(i, metric); i++) {
    if (i) out << ',';
    out << "{\"start\":" << double(metric.first) / sampleRate
        << ",\"duration\":" << double(metric.end - metric.first) / sampleRate << ',';
    metricJson(out, metric);
    out << '}';
  }
  out << "],\"modelWindows\":[";
  ModelHop hop;
  for (int i = 0; core->hops.read(i, hop); i++) {
    if (i) out << ',';
    out << "{\"start\":" << double(hop.first) / sampleRate << ",\"usable\":" << (hop.usable ? "true" : "false")
        << ",\"scores\":";
    if (!hop.usable) out << "null";
    else {
      out << '{';
      for (int c = 0; c < categories; c++) {
        if (c) out << ',';
        out << '"' << names[c] << "\":" << hop.scores[c];
      }
      out << '}';
    }
    out << '}';
  }
  out << ']';
}
}
