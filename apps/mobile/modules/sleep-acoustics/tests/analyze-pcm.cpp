#include "../shared/signal-api.h"
#include <array>
#include <chrono>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <thread>

int main(int argc, char **argv) {
  if (argc != 4) {
    std::cerr << "usage: analyze-pcm MODEL.tflite PCM16_MONO_16KHZ OUTPUT_FOLDER\n";
    return 2;
  }
  std::ifstream input(argv[2], std::ios::binary);
  if (!input || !std::filesystem::create_directory(argv[3])) return 2;
  auto signal = sleep_signal_open_model_file(argv[3], argv[1]);
  if (!signal) return 2;
  std::array<int16_t, 7680> samples;
  int result = 0;
  do {
    input.read(reinterpret_cast<char *>(samples.data()), sizeof(samples));
    const int count = input.gcount() / sizeof(int16_t);
    if (!count) break;
    result = sleep_signal_add(signal, samples.data(), count);
    // Pace the input at 16 kHz to exercise the same queue budget as a capture.
    std::this_thread::sleep_for(std::chrono::microseconds(count * 1000000LL / 16000));
  } while (!result);
  const bool finished = sleep_signal_finish(signal, result < 0 ? "error" : "stopped");
  sleep_signal_close(signal);
  if (!finished || result < 0) return 1;
  char *summary = sleep_signal_summary(argv[3]);
  std::cout << summary << '\n';
  sleep_signal_free(summary);
  const auto json = std::filesystem::path(argv[3]) / "results.json";
  return sleep_signal_export(argv[3], json.string().c_str()) ? 0 : 1;
}
