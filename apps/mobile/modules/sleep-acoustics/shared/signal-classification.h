#pragma once
#include "signal-analysis.h"

namespace acoustics {
// A relative recording level used to inspect quiet periods during testing.
constexpr double silencePower = 0.000003162277660168379; // -55 dBFS RMS

inline bool isRelativeSilence(const Frame &frame) {
  return frame.power <= silencePower;
}
}
