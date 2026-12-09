#include "respiration.h"
#include "signal-analysis.h"
#include <algorithm>
#include <cmath>
#include <limits>

namespace acoustics {
void RespiratoryBand::reset() {
  baseline.fill(0);
  lowpass.fill(0);
}

std::array<double, energyCells> RespiratoryBand::measure(const std::array<int16_t, yamnetSamples> &pcm) {
  const double high = 1 - std::exp(-2 * 3.141592653589793 * 150 / sampleRate);
  const double low = 1 - std::exp(-2 * 3.141592653589793 * 1800 / sampleRate);
  constexpr int center = (yamnetSamples - yamnetHop) / 2;
  constexpr int cellSamples = yamnetHop / energyCells;
  std::array<double, energyCells> powers{};
  for (int i = 0; i < yamnetHop; i++) {
    double value = pcm[center + i] / 32768.0;
    for (int pole = 0; pole < 2; pole++) {
      baseline[pole] += high * (value - baseline[pole]);
      value -= baseline[pole];
      lowpass[pole] += low * (value - lowpass[pole]);
      value = lowpass[pole];
    }
    powers[i / cellSamples] += value * value / cellSamples;
  }
  return powers;
}

RespiratoryMetrics estimateRespiration(const std::array<BreathingHop, respirationHops> &hops) {
  constexpr int cells = respirationHops * energyCells;
  constexpr int minLag = int(60 / 35.0 / energySeconds + 0.5);
  constexpr int maxLag = int(60 / 6.0 / energySeconds);
  constexpr double floorPower = 1e-10;
  std::array<double, cells> background{}, target{}, envelope{};
  std::array<bool, cells> valid{};
  int backgroundCount = 0, targetCount = 0, usableCount = 0;
  double sum = 0, sumX = 0, sumXX = 0, sumXY = 0;
  for (int i = 0; i < cells; i++) {
    const auto &hop = hops[i / energyCells];
    if (!hop.usable) continue;
    const double power = hop.energy[i % energyCells];
    valid[i] = true;
    envelope[i] = std::log(std::max(floorPower, power));
    if (hop.target) target[targetCount++] = power;
    else background[backgroundCount++] = power;
    usableCount++;
    sum += envelope[i];
    sumX += i;
    sumXX += double(i) * i;
    sumXY += i * envelope[i];
  }
  RespiratoryMetrics result;
  if (usableCount < cells * 3 / 4 || targetCount < energyCells * 4 || backgroundCount < energyCells * 4) return result;
  const int noiseIndex = (backgroundCount - 1) / 5;
  const int targetIndex = (targetCount - 1) * 3 / 4;
  std::nth_element(background.begin(), background.begin() + noiseIndex, background.begin() + backgroundCount);
  std::nth_element(target.begin(), target.begin() + targetIndex, target.begin() + targetCount);
  const double noise = background[noiseIndex];
  const double signal = target[targetIndex] - noise;
  if (noise < floorPower || signal <= 0) return result;
  result.snrDb = 10 * std::log10(signal / noise);
  result.hasSnr = true;
  if (result.snrDb < 3) return result;

  const double slope = (sumXY - sumX * sum / usableCount) / (sumXX - sumX * sumX / usableCount);
  const double intercept = (sum - slope * sumX) / usableCount;
  for (int i = 0; i < cells; i++) envelope[i] -= intercept + slope * i;
  std::array<double, maxLag + 2> correlation{};
  for (int lag = minLag - 1; lag <= maxLag + 1; lag++) {
    double cross = 0, left = 0, right = 0;
    int pairs = 0;
    for (int i = lag; i < cells; i++) {
      if (!valid[i] || !valid[i - lag]) continue;
      cross += envelope[i] * envelope[i - lag];
      left += envelope[i] * envelope[i];
      right += envelope[i - lag] * envelope[i - lag];
      pairs++;
    }
    if (pairs >= (cells - lag) * 3 / 5 && left * right > std::numeric_limits<double>::epsilon()) {
      correlation[lag] = cross / std::sqrt(left * right);
    }
  }
  double strongest = 0.50;
  for (int lag = minLag; lag <= maxLag; lag++) {
    if (correlation[lag] >= correlation[lag - 1] && correlation[lag] > correlation[lag + 1]) {
      strongest = std::max(strongest, correlation[lag]);
    }
  }
  if (strongest == 0.50) return result;
  for (int lag = minLag; lag <= maxLag; lag++) {
    if (correlation[lag] < std::max(0.50, strongest * 0.9) ||
        correlation[lag] < correlation[lag - 1] || correlation[lag] <= correlation[lag + 1]) continue;
    const double curvature = correlation[lag - 1] - 2 * correlation[lag] + correlation[lag + 1];
    const double offset = 0.5 * (correlation[lag - 1] - correlation[lag + 1]) / curvature;
    result.bpm = 60 / ((lag + offset) * energySeconds);
    result.periodicity = correlation[lag];
    break;
  }
  return result;
}
}
