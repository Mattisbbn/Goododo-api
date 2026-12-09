import AVFoundation
import ExpoModulesCore
import UIKit

public final class SleepAcousticsModule: Module {
  private let capture = MicrophoneCapture()
  private let sessions = SessionFiles()
  private var player: AVAudioPlayer?
  private var playbackTimer: Timer?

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
      guard self.capture.phase == "idle" else {
        throw acousticsError("Une capture est déjà en cours.")
      }
      self.stopPlayback()
      try self.capture.start(folder: self.sessions.newCapture())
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

    AsyncFunction("summary") { (id: String) in try self.sessions.summary(id) }

    AsyncFunction("history") { try self.sessions.history() }

    AsyncFunction("saveEvaluation") { (id: String, payload: String) in
      try self.sessions.saveEvaluation(id, payload: payload)
    }

    AsyncFunction("timeline") { (id: String) in
      let folder = try self.sessions.finished(id)
      guard let data = sleep_signal_timeline(folder.path) else {
        throw acousticsError("Impossible de lire la timeline de cette session.")
      }
      return transferString(data)
    }

    AsyncFunction("view") { (id: String, start: Double, end: Double, columns: Int) in
      transferString(sleep_signal_view(try self.sessions.finished(id).path, start, end, Int32(clamping: columns)))
    }

    AsyncFunction("inspect") { (id: String, position: Double) in
      transferString(sleep_signal_inspect(try self.sessions.finished(id).path, position))
    }

    AsyncFunction("play") { (id: String, start: Double, end: Double) in
      try self.play(folder: self.sessions.finished(id), start: start, end: end)
    }.runOnQueue(.main)

    AsyncFunction("stopPlayback") { self.stopPlayback() }.runOnQueue(.main)

    AsyncFunction("remove") { (id: String) in
      guard self.capture.phase == "idle" else { throw acousticsError("Arrêtez la capture avant de la supprimer.") }
      self.stopPlayback()
      try self.sessions.remove(id)
      self.capture.resetError()
    }.runOnQueue(.main)

    AsyncFunction("prepareExport") { (id: String) in
      guard let path = sleep_signal_prepare_export(try self.sessions.finished(id).path) else {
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

  private func play(folder: URL, start: Double, end: Double) throws {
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
