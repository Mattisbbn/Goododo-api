#include <jni.h>
#include <android/asset_manager_jni.h>
#include <array>
#include "../shared/signal-api.h"

namespace {
class Utf {
  JNIEnv *env;
  jstring value;
public:
  const char *text;
  Utf(JNIEnv *env, jstring value) : env(env), value(value), text(env->GetStringUTFChars(value, nullptr)) {}
  ~Utf() { if (text) env->ReleaseStringUTFChars(value, text); }
};

SleepSignal *signal(jlong handle) { return reinterpret_cast<SleepSignal *>(handle); }

jstring transfer(JNIEnv *env, char *value) {
  auto output = env->NewStringUTF(value ? value : "null");
  sleep_signal_free(value);
  return output;
}
}

#define METHOD(name) Java_expo_modules_sleepacoustics_SignalBridge_##name

extern "C" JNIEXPORT jlong JNICALL METHOD(open)(JNIEnv *env, jobject, jstring folder, jobject assets) {
  Utf path(env, folder);
  if (!path.text) return 0;
  auto manager = AAssetManager_fromJava(env, assets);
  auto model = manager ? AAssetManager_open(manager, "yamnet.tflite", AASSET_MODE_BUFFER) : nullptr;
  auto result = sleep_signal_open_model(path.text,
    model ? static_cast<const uint8_t *>(AAsset_getBuffer(model)) : nullptr,
    model ? AAsset_getLength(model) : 0);
  if (model) AAsset_close(model);
  return reinterpret_cast<jlong>(result);
}

extern "C" JNIEXPORT jint JNICALL METHOD(add)(JNIEnv *env, jobject, jlong handle, jshortArray input, jint count) {
  std::array<int16_t, 1024> samples;
  if (count < 0 || count > int(samples.size()) || count > env->GetArrayLength(input)) return -1;
  env->GetShortArrayRegion(input, 0, count, samples.data());
  return env->ExceptionCheck() ? -1 : sleep_signal_add(signal(handle), samples.data(), count);
}

extern "C" JNIEXPORT jstring JNICALL METHOD(live)(JNIEnv *env, jobject, jlong handle) {
  return transfer(env, sleep_signal_live(signal(handle)));
}

extern "C" JNIEXPORT jboolean JNICALL METHOD(finish)(JNIEnv *env, jobject, jlong handle, jstring reason) {
  Utf value(env, reason);
  return value.text && sleep_signal_finish(signal(handle), value.text);
}

extern "C" JNIEXPORT void JNICALL METHOD(close)(JNIEnv *, jobject, jlong handle) {
  sleep_signal_close(signal(handle));
}

extern "C" JNIEXPORT jstring JNICALL METHOD(summary)(JNIEnv *env, jobject, jstring folder) {
  Utf path(env, folder);
  return transfer(env, path.text ? sleep_signal_summary(path.text) : nullptr);
}

extern "C" JNIEXPORT jstring JNICALL METHOD(timeline)(JNIEnv *env, jobject, jstring folder) {
  Utf path(env, folder);
  auto data = path.text ? sleep_signal_timeline(path.text) : nullptr;
  return data ? transfer(env, data) : nullptr;
}

extern "C" JNIEXPORT jstring JNICALL METHOD(view)(JNIEnv *env, jobject, jstring folder, jdouble start, jdouble end, jint columns) {
  Utf path(env, folder);
  return transfer(env, path.text ? sleep_signal_view(path.text, start, end, columns) : nullptr);
}

extern "C" JNIEXPORT jstring JNICALL METHOD(inspect)(JNIEnv *env, jobject, jstring folder, jdouble position) {
  Utf path(env, folder);
  return transfer(env, path.text ? sleep_signal_inspect(path.text, position) : nullptr);
}

extern "C" JNIEXPORT jstring JNICALL METHOD(prepareExport)(JNIEnv *env, jobject, jstring folder) {
  Utf source(env, folder);
  auto path = source.text ? sleep_signal_prepare_export(source.text) : nullptr;
  return path ? transfer(env, path) : nullptr;
}
