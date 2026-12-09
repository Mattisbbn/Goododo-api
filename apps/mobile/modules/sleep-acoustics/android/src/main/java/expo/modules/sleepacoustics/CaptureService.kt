package expo.modules.sleepacoustics

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioRecordingConfiguration
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.io.File

internal object CaptureState {
  val lock = Any()
  @Volatile var phase = "idle"
  @Volatile var error: String? = null
  @Volatile var stopReason: String? = null
  var handle = 0L // Guarded by lock. Only the capture worker closes it.
}

class CaptureService : Service() {
  companion object {
    private const val START = "goododo.acoustics.START"
    private const val STOP = "goododo.acoustics.STOP"
    private const val RATE = 16000

    fun start(context: Context, folder: File) {
      synchronized(CaptureState.lock) {
        check(CaptureState.phase == "idle") { "Une capture est déjà en cours." }
        CaptureState.error = null
        CaptureState.stopReason = null
        CaptureState.phase = "starting"
        try {
          val intent = Intent(context, CaptureService::class.java).setAction(START)
            .putExtra("folder", folder.path)
          ContextCompat.startForegroundService(context, intent)
        } catch (error: Exception) {
          CaptureState.phase = "idle"
          throw error
        }
      }
    }

    fun requestStop(reason: String) {
      synchronized(CaptureState.lock) {
        if (CaptureState.phase != "idle" && CaptureState.stopReason == null) {
          CaptureState.stopReason = reason
          CaptureState.phase = "stopping"
        }
      }
    }
  }

  private var worker: Thread? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == STOP) {
      requestStop("stopped")
      if (worker == null) stopSelf()
      return START_NOT_STICKY
    }
    if (intent?.action != START || worker != null) return START_NOT_STICKY
    try {
      val folder = File(requireNotNull(intent.getStringExtra("folder")))
      ServiceCompat.startForeground(this, 16058, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
      worker = Thread({ capture(folder) }, "Goododo PCM").also { it.start() }
    } catch (error: Exception) {
      CaptureState.error = error.localizedMessage ?: "Impossible de démarrer le service microphone."
      CaptureState.phase = "idle"
      stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    if (worker != null) requestStop("interrupted")
    super.onDestroy()
  }

  private fun notification(): Notification {
    val channel = "goododo-acoustics"
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(channel, "Capture acoustique Goododo", NotificationManager.IMPORTANCE_LOW)
      )
      Notification.Builder(this, channel)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val stop = PendingIntent.getService(this, 1, Intent(this, CaptureService::class.java).setAction(STOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    return builder
      .setSmallIcon(android.R.drawable.ic_btn_speak_now)
      .setContentTitle("Goododo · Enregistrement en cours")
      .setContentText("Le microphone reste actif lorsque l’écran est verrouillé.")
      .setOngoing(true)
      .addAction(Notification.Action.Builder(null, "Arrêter", stop).build())
      .build()
  }

  @SuppressLint("MissingPermission")
  private fun capture(folder: File) {
    var recorder: AudioRecord? = null
    var recordingCallback: AudioManager.AudioRecordingCallback? = null
    var handle = 0L
    val wake = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Goododo:SleepAcoustics")
    try {
      check(ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
        android.content.pm.PackageManager.PERMISSION_GRANTED) { "Autorisation microphone requise." }
      val minimum = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
      check(minimum > 0) { "Le microphone ne fournit pas de PCM à 16 kHz." }
      val audioManager = getSystemService(AudioManager::class.java)
      val source = if (audioManager.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED) == "true")
        MediaRecorder.AudioSource.UNPROCESSED else MediaRecorder.AudioSource.VOICE_RECOGNITION
      val audio = AudioRecord(source, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT,
        maxOf(minimum * 2, 8192))
      recorder = audio
      check(audio.state == AudioRecord.STATE_INITIALIZED && audio.sampleRate == RATE) {
        "Le format du microphone est indisponible."
      }
      check(folder.mkdirs() || folder.isDirectory) { "Le stockage local est indisponible." }
      handle = SignalBridge.open(folder.path, assets)
      check(handle != 0L) { "Impossible d’ouvrir les fichiers de capture." }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val callback = object : AudioManager.AudioRecordingCallback() {
          override fun onRecordingConfigChanged(configs: MutableList<AudioRecordingConfiguration>) {
            if (audio.activeRecordingConfiguration?.isClientSilenced == true) requestStop("interrupted")
          }
        }
        audio.registerAudioRecordingCallback(mainExecutor, callback)
        recordingCallback = callback
      }
      wake.acquire(24 * 60 * 60 * 1000L + 60_000)
      audio.startRecording()
      check(audio.recordingState == AudioRecord.RECORDSTATE_RECORDING) { "Le microphone n’a pas démarré." }
      synchronized(CaptureState.lock) {
        CaptureState.handle = handle
        if (CaptureState.stopReason == null) CaptureState.phase = "recording"
      }
      val samples = ShortArray(1024)
      while (CaptureState.stopReason == null) {
        val count = audio.read(samples, 0, samples.size, AudioRecord.READ_BLOCKING)
        if (count < 0) {
          requestStop("interrupted")
          break
        }
        if (count > 0) {
          val result = SignalBridge.add(handle, samples, count)
          check(result >= 0) { "Échec d’écriture de la capture. Vérifiez l’espace disponible." }
          if (result > 0) requestStop("limit")
        }
      }
    } catch (error: Exception) {
      CaptureState.error = error.localizedMessage ?: "Erreur microphone."
      requestStop("error")
    } finally {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        recordingCallback?.let { recorder?.unregisterAudioRecordingCallback(it) }
      }
      recorder?.let {
        runCatching { it.stop() }
        it.release()
      }
      synchronized(CaptureState.lock) {
        if (handle != 0L) {
          if (!SignalBridge.finish(handle, CaptureState.stopReason ?: "interrupted")) {
            CaptureState.error = "Impossible de finaliser les fichiers locaux."
          }
          SignalBridge.close(handle)
          CaptureState.handle = 0
        }
      }
      if (wake.isHeld) wake.release()
      Handler(Looper.getMainLooper()).post {
        worker = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        CaptureState.phase = "idle"
      }
    }
  }
}
