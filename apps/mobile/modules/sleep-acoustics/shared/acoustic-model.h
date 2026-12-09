#pragma once
#include <iosfwd>
#include <memory>
#include <string>
#include <cstdint>

namespace acoustics {
class AcousticModel {
  struct Impl;
  std::unique_ptr<Impl> core;
public:
  AcousticModel(const std::string &folder, const uint8_t *model, size_t size);
  ~AcousticModel();
  void add(const int16_t *samples, int count);
  void finish();
  void summary(std::ostream &out) const;
  void live(std::ostream &out) const;
};

class AnalysisIndex {
  struct Impl;
  std::unique_ptr<Impl> core;
public:
  explicit AnalysisIndex(const std::string &folder);
  ~AnalysisIndex();
  void column(std::ostream &out, double start, double end);
  void inspection(std::ostream &out, double position);
  void exportData(std::ostream &out, bool &firstEvent);
  void exportMetrics(std::ostream &out);
};
}
