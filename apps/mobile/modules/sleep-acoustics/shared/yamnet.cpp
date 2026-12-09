#include "yamnet.h"
#include <algorithm>
#include <cmath>
#include <vector>
#ifdef __ANDROID__
#include <dlfcn.h>
#endif

// Stable public LiteRT Interpreter C ABI. Android resolves the symbols from
// the bundled AAR; Apple links the TensorFlowLiteC pod directly.
extern "C" {
struct TfLiteModel;
struct TfLiteInterpreterOptions;
struct TfLiteInterpreter;
struct TfLiteTensor;
TfLiteModel *TfLiteModelCreate(const void *, size_t);
void TfLiteModelDelete(TfLiteModel *);
TfLiteInterpreterOptions *TfLiteInterpreterOptionsCreate();
void TfLiteInterpreterOptionsDelete(TfLiteInterpreterOptions *);
void TfLiteInterpreterOptionsSetNumThreads(TfLiteInterpreterOptions *, int32_t);
TfLiteInterpreter *TfLiteInterpreterCreate(const TfLiteModel *, const TfLiteInterpreterOptions *);
void TfLiteInterpreterDelete(TfLiteInterpreter *);
int TfLiteInterpreterAllocateTensors(TfLiteInterpreter *);
int TfLiteInterpreterInvoke(TfLiteInterpreter *);
TfLiteTensor *TfLiteInterpreterGetInputTensor(const TfLiteInterpreter *, int32_t);
const TfLiteTensor *TfLiteInterpreterGetOutputTensor(const TfLiteInterpreter *, int32_t);
int TfLiteTensorType(const TfLiteTensor *);
size_t TfLiteTensorByteSize(const TfLiteTensor *);
int TfLiteTensorCopyFromBuffer(TfLiteTensor *, const void *, size_t);
int TfLiteTensorCopyToBuffer(const TfLiteTensor *, void *, size_t);
}

namespace acoustics {
struct Yamnet::Impl {
#if defined(__ANDROID__) || defined(__APPLE__)
#ifdef __ANDROID__
  void *library = dlopen("libtensorflowlite_jni.so", RTLD_NOW | RTLD_LOCAL);
#define BIND(fn) decltype(&::fn) fn = library ? reinterpret_cast<decltype(&::fn)>(dlsym(library, #fn)) : nullptr;
#else
#define BIND(fn) decltype(&::fn) fn = &::fn;
#endif
#define API(X) X(TfLiteModelCreate) X(TfLiteModelDelete) \
  X(TfLiteInterpreterOptionsCreate) X(TfLiteInterpreterOptionsDelete) X(TfLiteInterpreterOptionsSetNumThreads) \
  X(TfLiteInterpreterCreate) X(TfLiteInterpreterDelete) X(TfLiteInterpreterAllocateTensors) X(TfLiteInterpreterInvoke) \
  X(TfLiteInterpreterGetInputTensor) X(TfLiteInterpreterGetOutputTensor) X(TfLiteTensorType) X(TfLiteTensorByteSize) \
  X(TfLiteTensorCopyFromBuffer) X(TfLiteTensorCopyToBuffer)
  API(BIND)
#undef BIND

  std::vector<uint8_t> bytes;
  TfLiteModel *model = nullptr;
  TfLiteInterpreter *interpreter = nullptr;
  TfLiteTensor *input = nullptr;
  const TfLiteTensor *output = nullptr;
  std::array<float, yamnetSamples> floats{};
  bool ready = false;

  Impl(const uint8_t *data, size_t size) {
#define CHECK(fn) if (!fn) return;
    API(CHECK)
#undef CHECK
#undef API
    bytes.assign(data, data + size);
    model = TfLiteModelCreate(bytes.data(), bytes.size());
    if (!model) return;
    auto options = TfLiteInterpreterOptionsCreate();
    if (!options) return;
    TfLiteInterpreterOptionsSetNumThreads(options, 1);
    interpreter = TfLiteInterpreterCreate(model, options);
    TfLiteInterpreterOptionsDelete(options);
    if (!interpreter || TfLiteInterpreterAllocateTensors(interpreter) != 0) return;
    input = TfLiteInterpreterGetInputTensor(interpreter, 0);
    output = TfLiteInterpreterGetOutputTensor(interpreter, 0);
    constexpr int float32 = 1; // kTfLiteFloat32
    ready = input && output && TfLiteTensorType(input) == float32 && TfLiteTensorType(output) == float32 &&
      TfLiteTensorByteSize(input) == floats.size() * sizeof(float) &&
      TfLiteTensorByteSize(output) == yamnetClasses * sizeof(float);
  }
  ~Impl() {
    if (interpreter) TfLiteInterpreterDelete(interpreter);
    if (model) TfLiteModelDelete(model);
#ifdef __ANDROID__
    if (library) dlclose(library);
#endif
  }
  bool run(const std::array<int16_t, yamnetSamples> &pcm, std::array<float, yamnetClasses> &scores) {
    std::transform(pcm.begin(), pcm.end(), floats.begin(), [](int16_t sample) { return sample / 32768.f; });
    return TfLiteTensorCopyFromBuffer(input, floats.data(), floats.size() * sizeof(float)) == 0 &&
      TfLiteInterpreterInvoke(interpreter) == 0 &&
      TfLiteTensorCopyToBuffer(output, scores.data(), scores.size() * sizeof(float)) == 0 &&
      std::all_of(scores.begin(), scores.end(), [](float score) { return std::isfinite(score); });
  }
#else
  bool ready = false;
  Impl(const uint8_t *, size_t) {}
  bool run(const std::array<int16_t, yamnetSamples> &, std::array<float, yamnetClasses> &) { return false; }
#endif
};

Yamnet::Yamnet(const uint8_t *model, size_t size) : core(std::make_unique<Impl>(model, size)) {}
Yamnet::~Yamnet() = default;
bool Yamnet::ready() const { return core->ready; }
bool Yamnet::run(const std::array<int16_t, yamnetSamples> &pcm, std::array<float, yamnetClasses> &scores) {
  return ready() && core->run(pcm, scores);
}
}
