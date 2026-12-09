#pragma once
#include <array>
#include <cstddef>
#include <cstdint>
#include <memory>

namespace acoustics {
constexpr int yamnetSamples = 15600;
constexpr int yamnetHop = 7680;
constexpr int yamnetClasses = 521;

class Yamnet {
  struct Impl;
  std::unique_ptr<Impl> core;
public:
  Yamnet(const uint8_t *model, size_t size);
  ~Yamnet();
  bool ready() const;
  bool run(const std::array<int16_t, yamnetSamples> &pcm, std::array<float, yamnetClasses> &scores);
};
}
