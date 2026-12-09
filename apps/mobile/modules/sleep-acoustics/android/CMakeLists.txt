cmake_minimum_required(VERSION 3.22.1)
project(sleep_acoustics LANGUAGES CXX)
add_library(sleep_acoustics SHARED jni.cpp ../shared/signal.cpp ../shared/signal-analysis.cpp
  ../shared/acoustic-model.cpp ../shared/respiration.cpp ../shared/yamnet.cpp)
target_compile_features(sleep_acoustics PRIVATE cxx_std_17)
target_link_libraries(sleep_acoustics PRIVATE android dl)
