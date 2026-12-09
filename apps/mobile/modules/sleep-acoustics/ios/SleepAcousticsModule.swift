import AVFoundation
import ExpoModulesCore
import UIKit

public final class SleepAcousticsModule: Module {
  private let capture = MicrophoneCapture()
  private var player: AVAudioPlayer?
  private var playbackTimer: Timer?

  private var folder: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("sleep-acoustics", isDirectory: true)
  }

  public func definition() -> ModuleDefinition {
    Name("SleepAcoustics")

    AsyncFunction("permission") { () -> String in
      let permission = AVAudioSession.sharedInstance().recordPermission
      if permission == .granted { return "granted" }
      return permission == .denied ? "blocked" : "unknown"
    }

    AsyncFunction("requestPermission") { (promise: Promise) in
      AVAudioSession.sharedInstance().requestRecordPermission { granted in
        promise.resolve(granted ? "granted" : "blocked")
      }
    }.runOnQueue(.main)

    AsyncFunction("start") {
      guard UIApplication.shared.applicationState == .active else {
        throw acousticsError("Ouvrez la page pour démarrer la capture.")
      }
      guard AVAudioSession.sharedInstance().recordPermission == .granted else {
        throw acousticsError("Autorisation microphone requise.")
      }
      guard !FileManager.default.fileExists(atPath: self.folder.appendingPathComponent("summary.json").path) else {
        throw acousticsError("Supprimez la session précédente avant de recommencer.")
      }
      try self.capture.start(folder: self.folder)
    }.runOnQueue(.main)

    AsyncFunction("stop") { self.capture.stop() }.runOnQueue(.main)

    AsyncFunction("status") { () -> [String: Any?] in
      [
        "phase": self.capture.phase,
        "error": self.capture.error,
        "live": self.capture.live(),
        "playback": self.player?.currentTime
      ]
    }.runOnQueue(.main)

    AsyncFunction("summary") { transferString(sleep_signal_summary(self.folder.path)) }

    AsyncFunction("timeline") {
      guard let data = sleep_signal_timeline(self.folder.path) else {
        throw acousticsError("Impossible de lire la timeline de cette session.")
      }
      return transferString(data)
    }

    AsyncFunction("view") { (start: Double, end: Double, columns: Int) in
      transferString(sleep_signal_view(self.folder.path, start, end, Int32(clamping: columns)))
    }

    AsyncFunction("inspect") { (position: Double) in
      transferString(sleep_signal_inspect(self.folder.path, position))
    }

    AsyncFunction("play") { (start: Double, end: Double) in
      try self.play(start: start, end: end)
    }.runOnQueue(.main)

    AsyncFunction("stopPlayback") { self.stopPlayback() }.runOnQueue(.main)

    AsyncFunction("remove") {
      guard self.capture.phase == "idle" else { throw acousticsError("Arrêtez la capture avant de la supprimer.") }
      self.stopPlayback()
      if FileManager.default.fileExists(atPath: self.folder.path) {
        try FileManager.default.removeItem(at: self.folder)
      }
      self.capture.resetError()
    }.runOnQueue(.main)

    AsyncFunction("prepareExport") {
      guard let path = sleep_signal_prepare_export(self.folder.path) else {
        throw acousticsError("Impossible d’écrire le JSON.")
      }
      return URL(fileURLWithPath: transferString(path)).absoluteString
    }

    OnDestroy {
      DispatchQueue.main.async { [capture = self.capture, player = self.player, timer = self.playbackTimer] in
        timer?.invalidate()
        player?.stop()
        capture.stop(reason: "interrupted")
      }
    }
  }

  private func play(start: Double, end: Double) throws {
    guard capture.phase == "idle", start >= 0, end > start else {
      throw acousticsError("Intervalle de lecture invalide.")
    }
    stopPlayback()
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback)
      try session.setActive(true)
      let audio = try AVAudioPlayer(contentsOf: folder.appendingPathComponent("recording.wav"))
      audio.currentTime = start
      guard audio.play() else { throw acousticsError("Impossible de lire la capture locale.") }
      player = audio
      let timer = Timer(timeInterval: 0.04, repeats: true) { [weak self] _ in
        guard let self, let player = self.player else { return }
        if !player.isPlaying || player.currentTime >= end { self.stopPlayback() }
      }
      playbackTimer = timer
      RunLoop.main.add(timer, forMode: .common)
    } catch {
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      throw error
    }
  }

  private func stopPlayback() {
    playbackTimer?.invalidate()
    playbackTimer = nil
    guard let player else { return }
    player.stop()
    self.player = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
}
