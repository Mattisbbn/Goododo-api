#pragma once
#include <array>
#include <cstdint>

namespace acoustics {
constexpr int sampleRate = 16000;
constexpr int windowSize = 1024;
constexpr int bandCount = 32;
constexpr double windowSeconds = double(windowSize) / sampleRate;
constexpr double floorDb = -100;

struct Frame {
  float low = 0;
  float high = 0;
  float power = 0;
  float dominantHz = 0;
  int32_t count = 0;
  int32_t clipped = 0;
  std::array<uint8_t, bandCount> spectrum{};
};

class FFT {
  std::array<double, windowSize> real{}, imag{}, hann{};
  std::array<double, windowSize / 2> cosine{}, sine{};
  std::array<int, windowSize> reversed{};

public:
  FFT();
  Frame measure(const int16_t *input, int count);
};
}
