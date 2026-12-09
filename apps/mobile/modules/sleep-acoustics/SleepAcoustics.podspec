Pod::Spec.new do |s|
  s.name           = 'SleepAcoustics'
  s.version        = '1.0.0'
  s.summary        = 'Goododo acoustic recording and signal analysis'
  s.description    = s.summary
  s.license        = { :type => 'MIT' }
  s.author         = 'Goododo'
  s.homepage       = 'https://expo.dev'
  s.platform       = :ios, '16.4'
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'TensorFlowLiteC', '2.17.0'
  s.resource_bundles = { 'SleepAcousticsModels' => ['models/yamnet.tflite', 'models/LICENSE-YAMNET.txt'] }
  s.source_files   = 'ios/*.swift', 'shared/*.{h,cpp}'
  s.public_header_files = 'shared/signal-api.h'
  s.private_header_files = 'shared/{acoustic-model,respiration,signal-analysis,signal-classification,yamnet}.h'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17' }
end
