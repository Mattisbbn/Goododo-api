#include "signal-analysis.h"
#include <algorithm>
#include <cmath>

namespace acoustics {
namespace {
constexpr double pi = 3.14159265358979323846;
}

FFT::FFT() {
  for (int i = 0; i < windowSize; i++) {
    hann[i] = 0.5 - 0.5 * std::cos(2 * pi * i / windowSize);
    if (i > 0) reversed[i] = (reversed[i / 2] / 2) + (i % 2) * (windowSize / 2);
  }
  for (int i = 0; i < windowSize / 2; i++) {
    cosine[i] = std::cos(2 * pi * i / windowSize);
    sine[i] = -std::sin(2 * pi * i / windowSize);
  }
}

Frame FFT::measure(const int16_t *input, int count) {
  Frame frame;
  frame.count = count;
  frame.low = frame.high = double(input[0]) / 32768;
  double sum = 0, squares = 0;
  for (int i = 0; i < count; i++) {
    const float value = float(input[i]) / 32768;
    frame.low = std::min(frame.low, value);
    frame.high = std::max(frame.high, value);
    frame.clipped += input[i] == INT16_MIN || input[i] == INT16_MAX;
    squares += value * value;
    sum += value;
  }
  frame.power = squares / count;
  const double mean = sum / count;
  for (int i = 0; i < windowSize; i++) {
    if (i < count) {
      const double weight = count == windowSize ? hann[i] : 0.5 - 0.5 * std::cos(2 * pi * i / count);
      real[reversed[i]] = (double(input[i]) / 32768 - mean) * weight;
    } else {
      real[reversed[i]] = 0;
    }
  }
  imag.fill(0);
  for (int size = 2; size <= windowSize; size *= 2) {
    for (int start = 0; start < windowSize; start += size) {
      for (int i = 0; i < size / 2; i++) {
        const int k = i * (windowSize / size);
        const int a = start + i;
        const int b = a + size / 2;
        const double r = real[b] * cosine[k] - imag[b] * sine[k];
        const double im = real[b] * sine[k] + imag[b] * cosine[k];
        real[b] = real[a] - r;
        imag[b] = imag[a] - im;
        real[a] += r;
        imag[a] += im;
      }
    }
  }
  std::array<double, bandCount> bands{};
  double strongest = 0;
  for (int i = 1; i <= windowSize / 2; i++) {
    const double scale = (i == windowSize / 2 ? 2.0 : 4.0) / count;
    const double power = (real[i] * real[i] + imag[i] * imag[i]) * scale * scale;
    const int band = std::min(bandCount - 1, i / (windowSize / 2 / bandCount));
    bands[band] = std::max(bands[band], power);
    if (power > strongest) {
      strongest = power;
      frame.dominantHz = i * (double(sampleRate) / windowSize);
    }
  }
  for (int i = 0; i < bandCount; i++) {
    const double level = bands[i] > 0 ? 10 * std::log10(bands[i]) : floorDb;
    frame.spectrum[i] = std::lround(std::clamp(level - floorDb, 0.0, -floorDb));
  }
  return frame;
}
}
