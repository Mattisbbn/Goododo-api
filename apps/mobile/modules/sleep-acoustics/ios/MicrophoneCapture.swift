import AVFoundation
import Foundation

func acousticsError(_ message: String) -> NSError {
  NSError(domain: "SleepAcoustics", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
}

func transferString(_ pointer: UnsafeMutablePointer<CChar>?) -> String {
  guard let pointer else { return "null" }
  defer { sleep_signal_free(pointer) }
  return String(cString: pointer)
}

final class MicrophoneCapture {
  private let lock = NSLock()
  private var writer: OpaquePointer?
  private var engine: AVAudioEngine?
  private var observers: [NSObjectProtocol] = []
  private(set) var error: String?
  private(set) var phase = "idle"

  func resetError() { error = nil }

  func live() -> String? {
    lock.lock()
    defer { lock.unlock() }
    return writer.map { transferString(sleep_signal_live($0)) }
  }

  func start(folder: URL) throws {
    guard phase == "idle" else { throw acousticsError("Une capture est déjà en cours.") }
    let session = AVAudioSession.sharedInstance()
    error = nil
    phase = "starting"
    do {
      let protection: [FileAttributeKey: Any] = [
        .protectionKey: FileProtectionType.completeUntilFirstUserAuthentication
      ]
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      // The open files must remain usable after the first device unlock.
      try FileManager.default.setAttributes(protection, ofItemAtPath: folder.path)
      try session.setCategory(.playAndRecord, mode: .measurement)
      try session.setActive(true)
      let device = AVAudioEngine()
      let input = device.inputNode
      let format = input.outputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0,
            let pcm = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000,
                                    channels: 1, interleaved: true),
            let converter = AVAudioConverter(from: format, to: pcm),
            let converted = AVAudioPCMBuffer(pcmFormat: pcm, frameCapacity: 8192) else {
        throw acousticsError("Le format du microphone est indisponible.")
      }
      let resources = Bundle(for: SleepAcousticsModule.self)
      let modelPath = [resources, Bundle.main].compactMap { bundle in
        bundle.url(forResource: "SleepAcousticsModels", withExtension: "bundle")
          .flatMap { Bundle(url: $0)?.path(forResource: "yamnet", ofType: "tflite") }
      }.first
      let newWriter = modelPath.map { sleep_signal_open_model_file(folder.path, $0) }
        ?? sleep_signal_open_model(folder.path, nil, 0)
      guard let newWriter else {
        throw acousticsError("Impossible d’ouvrir les fichiers de capture.")
      }
      lock.lock()
      writer = newWriter
      lock.unlock()
      for name in ["recording.wav", "frames.bin", "silence.bin"] {
        try FileManager.default.setAttributes(protection, ofItemAtPath: folder.appendingPathComponent(name).path)
      }
      engine = device
      input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in
        self?.consume(buffer, converter: converter, output: converted)
      }
      let notifications = NotificationCenter.default
      observers = [
        notifications.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) {
          [weak self] notice in
          if (notice.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) ==
              AVAudioSession.InterruptionType.began.rawValue {
            self?.stop(reason: "interrupted")
          }
        },
        notifications.addObserver(forName: .AVAudioEngineConfigurationChange, object: device, queue: .main) {
          [weak self] _ in self?.stop(reason: "interrupted")
        },
        notifications.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification,
                                  object: session, queue: .main) {
          [weak self] _ in self?.stop(reason: "interrupted")
        }
      ]
      device.prepare()
      try device.start()
      phase = "recording"
    } catch {
      stop(reason: "error")
      throw error
    }
  }

  private func consume(_ input: AVAudioPCMBuffer, converter: AVAudioConverter, output: AVAudioPCMBuffer) {
    lock.lock()
    let result: Int32
    if let writer {
      var supplied = false
      var conversionError: NSError?
      output.frameLength = 0
      let status = converter.convert(to: output, error: &conversionError) { _, flag in
        flag.pointee = supplied ? .noDataNow : .haveData
        if supplied { return nil }
        supplied = true
        return input
      }
      if status == .error {
        result = -1
      } else if output.frameLength > 0 {
        if let samples = output.int16ChannelData {
          result = sleep_signal_add(writer, samples[0], Int32(output.frameLength))
        } else {
          result = -1
        }
      } else {
        result = 0
      }
    } else {
      result = 0
    }
    lock.unlock()
    if result != 0 {
      DispatchQueue.main.async { [weak self] in
        if result < 0 { self?.error = "Échec de conversion ou d’écriture de la capture." }
        self?.stop(reason: result > 0 ? "limit" : "error")
      }
    }
  }

  func stop(reason: String = "stopped") {
    guard phase != "idle" else { return }
    phase = "stopping"
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers.removeAll()
    engine?.inputNode.removeTap(onBus: 0)
    engine?.stop()
    engine = nil
    lock.lock()
    if let writer {
      if sleep_signal_finish(writer, reason) == 0 { error = "Impossible de finaliser les fichiers locaux." }
      sleep_signal_close(writer)
      self.writer = nil
    }
    lock.unlock()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    phase = "idle"
  }
}
