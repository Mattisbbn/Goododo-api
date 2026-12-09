package expo.modules.sleepacoustics

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class SleepAcousticsModule : Module() {
  private val sessions by lazy { SessionFiles(requireNotNull(appContext.reactContext)) }
  private val main = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null // Main thread only.
  @Volatile private var playback: Double? = null
  @Volatile private var playbackError: String? = null
  private var playbackEndMs = 0L

  private val advance = object : Runnable {
    override fun run() {
      val audio = player ?: return
      val position = runCatching { audio.currentPosition }.getOrNull()
      if (position == null || position >= playbackEndMs) releasePlayer()
      else {
        playback = position / 1000.0
        main.postDelayed(this, 40)
      }
    }
  }

  private fun releasePlayer() {
    main.removeCallbacks(advance)
    player?.release()
    player = null
    playback = null
  }

  private fun play(file: File, start: Double, end: Double) {
    releasePlayer()
    val audio = MediaPlayer()
    player = audio
    playbackError = null
    playback = start
    playbackEndMs = (end * 1000).toLong()
    try {
      audio.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
      audio.setDataSource(file.path)
      audio.setOnPreparedListener {
        if (player !== audio) return@setOnPreparedListener
        if (start == 0.0) {
          audio.start()
          main.post(advance)
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          audio.seekTo((start * 1000).toLong(), MediaPlayer.SEEK_CLOSEST)
        } else {
          @Suppress("DEPRECATION")
          audio.seekTo((start * 1000).toInt())
        }
      }
      audio.setOnSeekCompleteListener {
        if (player === audio) {
          audio.start()
          main.post(advance)
        }
      }
      audio.setOnCompletionListener { if (player === audio) releasePlayer() }
      audio.setOnErrorListener { _, _, _ ->
        if (player === audio) {
          releasePlayer()
          playbackError = "Impossible de lire la capture locale."
        }
        true
      }
      audio.prepareAsync()
    } catch (error: Exception) {
      releasePlayer()
      throw error
    }
  }

  override fun definition() = ModuleDefinition {
    Name("SleepAcoustics")

    AsyncFunction("start") {
      val activity = requireNotNull(appContext.currentActivity) { "Ouvrez la page pour démarrer la capture." }
      check(CaptureState.phase == "idle") { "Une capture est déjà en cours." }
      releasePlayer()
      playbackError = null
      CaptureService.start(activity, sessions.newCapture())
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("stop") { CaptureService.requestStop("stopped") }

    AsyncFunction("status") {
      synchronized(CaptureState.lock) {
        mapOf(
          "phase" to CaptureState.phase,
          "error" to (CaptureState.error ?: playbackError),
          "live" to CaptureState.handle.takeIf { it != 0L }?.let(SignalBridge::live),
          "playback" to playback,
        )
      }
    }

    AsyncFunction("summary") { id: String -> sessions.summary(id) }

    AsyncFunction("history") { sessions.history() }

    AsyncFunction("saveEvaluation") { id: String, payload: String -> sessions.saveEvaluation(id, payload) }

    AsyncFunction("timeline") { id: String ->
      val folder = sessions.finished(id)
      checkNotNull(SignalBridge.timeline(folder.path)) { "Impossible de lire la timeline de cette session." }
    }

    AsyncFunction("view") { id: String, start: Double, end: Double, columns: Int ->
      SignalBridge.view(sessions.finished(id).path, start, end, columns)
    }

    AsyncFunction("inspect") { id: String, position: Double ->
      SignalBridge.inspect(sessions.finished(id).path, position)
    }

    AsyncFunction("play") { id: String, start: Double, end: Double ->
      check(CaptureState.phase == "idle" && start >= 0 && end > start) { "Intervalle de lecture invalide." }
      play(File(sessions.finished(id), "recording.wav"), start, end)
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("stopPlayback") { releasePlayer() }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("remove") { id: String ->
      check(CaptureState.phase == "idle") { "Arrêtez la capture avant de la supprimer." }
      releasePlayer()
      sessions.remove(id)
      CaptureState.error = null
      playbackError = null
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    AsyncFunction("prepareExport") { id: String ->
      check(CaptureState.phase == "idle") { "Arrêtez la capture avant l’export." }
      val folder = sessions.finished(id)
      val path = checkNotNull(SignalBridge.prepareExport(folder.path)) { "Impossible d’écrire le JSON." }
      val source = File(path)
      val sharingFolder = File(requireNotNull(appContext.reactContext).cacheDir, "sleep-acoustics-exports/$id")
      check(sharingFolder.mkdirs() || sharingFolder.isDirectory) { "Impossible de préparer le partage." }
      val shareable = File(sharingFolder, source.name)
      check(source.renameTo(shareable)) { "Impossible de préparer le partage." }
      Uri.fromFile(shareable).toString()
    }

    OnDestroy {
      main.post { releasePlayer() }
    }
  }
}
