#pragma once
#include "yamnet.h"
#include <array>

namespace acoustics {
constexpr int respirationHops = 64;
constexpr int energyCells = 4;
constexpr double energySeconds = 0.12;

struct BreathingHop {
  std::array<double, energyCells> energy{};
  bool usable = false;
  bool target = false;
};

struct RespiratoryMetrics {
  float bpm = 0;
  float snrDb = 0;
  float periodicity = 0;
  bool hasSnr = false;
};

class RespiratoryBand {
  std::array<double, 2> baseline{}, lowpass{};
public:
  void reset();
  std::array<double, energyCells> measure(const std::array<int16_t, yamnetSamples> &pcm);
};

RespiratoryMetrics estimateRespiration(const std::array<BreathingHop, respirationHops> &hops);
}
