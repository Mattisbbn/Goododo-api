#include "../shared/signal-analysis.h"
#include "../shared/signal-api.h"
#include <array>
#include <cassert>
#include <cmath>
#include <filesystem>
#include <string>

namespace {
std::string take(char *text) {
  assert(text);
  std::string result(text);
  sleep_signal_free(text);
  return result;
}
}

int main(int argc, char **argv) {
  assert(argc == 2);
  const std::string folder(argv[1]);
  assert(std::filesystem::create_directories(folder));
  acoustics::FFT fft;
  std::array<int16_t, acoustics::windowSize> tone{}, silence{};
  for (size_t i = 0; i < tone.size(); i++) {
    tone[i] = std::lround(16384 * std::sin(i * 6.283185307179586 * 1000 / acoustics::sampleRate));
  }
  const auto frame = fft.measure(tone.data(), int(tone.size()));
  assert(frame.dominantHz == 1000);
  assert(std::abs(frame.power - 0.125) < 0.0001);
  assert(std::abs(frame.high - 0.5) < 0.0001);
  assert(frame.spectrum[4] == 94);

  auto signal = sleep_signal_open(folder.c_str());
  assert(signal);
  assert(sleep_signal_add(signal, tone.data(), 377) == 0);
  assert(sleep_signal_add(signal, tone.data() + 377, 647) == 0);
  assert(sleep_signal_add(signal, silence.data(), 1024) == 0);
  assert(sleep_signal_add(signal, silence.data(), 512) == 0);
  assert(sleep_signal_finish(signal, "stopped"));
  sleep_signal_close(signal);

  const auto summary = take(sleep_signal_summary(folder.c_str()));
  assert(summary.find("\"duration\":0.16") != std::string::npos);
  assert(summary.find("\"silenceCount\":1") != std::string::npos);
  assert(summary.find("\"silenceDuration\":0.096") != std::string::npos);
  const auto inspection = take(sleep_signal_inspect(folder.c_str(), 0.1));
  assert(inspection.find("\"start\":0.064,\"duration\":0.096,\"confidence\":null") != std::string::npos);
  const auto first = take(sleep_signal_inspect(folder.c_str(), 0));
  assert(first.find("\"dominantHz\":1000") != std::string::npos);
  assert(first.find("\"event\":null") != std::string::npos);
  const auto view = take(sleep_signal_view(folder.c_str(), 0, 0.16, 3));
  assert(view.find("\"silenceFraction\":1") != std::string::npos);
  assert(std::filesystem::file_size(folder + "/recording.wav") == 44 + 2560 * 2);
  assert(sleep_signal_export(folder.c_str(), (folder + "/result.json").c_str()));
  for (int attempt = 0; attempt < 2; attempt++) {
    const auto exportPath = take(sleep_signal_prepare_export(folder.c_str()));
    assert(std::filesystem::equivalent(exportPath, folder + "/export/goododo-acoustique.json"));
    assert(std::filesystem::file_size(exportPath) > 0);
    assert(!std::filesystem::exists(exportPath + ".tmp"));
  }

  const std::string clippedFolder = folder + "/clipped";
  assert(std::filesystem::create_directory(clippedFolder));
  signal = sleep_signal_open(clippedFolder.c_str());
  assert(signal);
  const int16_t clipped[] = {INT16_MIN, INT16_MAX, 0, 0};
  assert(sleep_signal_add(signal, clipped, 4) == 0);
  assert(sleep_signal_finish(signal, "interrupted"));
  sleep_signal_close(signal);
  const auto clippedSummary = take(sleep_signal_summary(clippedFolder.c_str()));
  assert(clippedSummary.find("\"unusablePercent\":100") != std::string::npos);
  assert(clippedSummary.find("\"analyzableDuration\":0") != std::string::npos);
  assert(clippedSummary.find("\"reason\":\"interrupted\"") != std::string::npos);

  const std::string noisyFolder = folder + "/peaks";
  assert(std::filesystem::create_directory(noisyFolder));
  signal = sleep_signal_open(noisyFolder.c_str());
  assert(signal);
  std::array<int16_t, acoustics::windowSize> ambient{}, transient{};
  for (size_t i = 0; i < tone.size(); i++) ambient[i] = tone[i] / 48;
  transient = ambient;
  transient[0] = 10000;
  for (int i = 0; i < 48; i++) {
    const auto &samples = i == 8 ? tone : (i == 13 || i == 38) ? transient : ambient;
    assert(sleep_signal_add(signal, samples.data(), samples.size()) == 0);
  }
  assert(sleep_signal_finish(signal, "stopped"));
  sleep_signal_close(signal);
  assert(take(sleep_signal_timeline(noisyFolder.c_str())) ==
    "{\"peaks\":[{\"start\":0.512,\"duration\":0.384},{\"start\":2.432,\"duration\":0.064}],\"events\":[]}");
  assert(take(sleep_signal_timeline(clippedFolder.c_str())) == "{\"peaks\":[],\"events\":[]}");
}
