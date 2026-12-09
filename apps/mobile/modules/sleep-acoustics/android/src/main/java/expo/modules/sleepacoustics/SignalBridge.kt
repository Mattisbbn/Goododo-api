package expo.modules.sleepacoustics

import androidx.annotation.Keep
import android.content.res.AssetManager

@Keep
internal object SignalBridge {
  init {
    System.loadLibrary("sleep_acoustics")
  }

  external fun open(folder: String, assets: AssetManager): Long
  external fun add(handle: Long, input: ShortArray, count: Int): Int
  external fun live(handle: Long): String
  external fun finish(handle: Long, reason: String): Boolean
  external fun close(handle: Long)
  external fun summary(folder: String): String
  external fun timeline(folder: String): String?
  external fun view(folder: String, start: Double, end: Double, columns: Int): String
  external fun inspect(folder: String, position: Double): String
  external fun prepareExport(folder: String): String?
}
