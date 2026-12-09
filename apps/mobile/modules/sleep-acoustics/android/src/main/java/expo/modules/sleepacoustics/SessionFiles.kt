package expo.modules.sleepacoustics

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID

internal class SessionFiles(private val context: Context) {
  private val root = File(context.noBackupFilesDir, "sleep-acoustics")
  private val legacy = File(context.cacheDir, "sleep-acoustics")

  private fun prepareRoot() {
    check(root.mkdirs() || root.isDirectory) { "Le stockage local est indisponible." }
    val destination = File(root, "legacy")
    if (File(legacy, "summary.json").isFile && !destination.exists()) {
      check(legacy.renameTo(destination)) { "Impossible de reprendre l’ancienne capture." }
    }
  }

  @Synchronized fun newCapture(): File {
    prepareRoot()
    // An unfinished capture has no playable WAV or completed summary.
    folders().filterNot { File(it, "summary.json").isFile }.forEach { it.deleteRecursively() }
    return File(root, UUID.randomUUID().toString())
  }

  private fun folders() = checkNotNull(root.listFiles()) { "Impossible de lire le stockage local." }
    .filter { it.isDirectory }

  private fun resolve(id: String): File? {
    if (id != "legacy" && runCatching { UUID.fromString(id).toString() }.getOrNull() != id) return null
    val folder = File(root, id)
    return folder.takeIf { File(it, "summary.json").isFile }
  }

  @Synchronized fun finished(id: String): File {
    prepareRoot()
    return checkNotNull(resolve(id)) { "Enregistrement introuvable." }
  }

  private fun evaluationFile(folder: File) = AtomicFile(File(folder, "evaluation.json"))

  private fun read(folder: File): JSONObject? {
    val summary = File(folder, "summary.json")
    if (!summary.isFile) return null
    val night = JSONObject(summary.readText())
    val estimatedTimes = !night.has("startedAt") || !night.has("endedAt")
    if (estimatedTimes) {
      val end = File(folder, "recording.wav").lastModified().takeIf { it > 0 } ?: summary.lastModified()
      night.put("startedAt", end - (night.getDouble("duration") * 1000).toLong())
      night.put("endedAt", end)
    }
    val evaluation = evaluationFile(folder)
    return night.put("id", folder.name)
      .put("estimatedTimes", estimatedTimes)
      .put("evaluation", if (evaluation.baseFile.isFile) JSONObject(evaluation.readFully().decodeToString())
        else JSONObject.NULL)
  }

  @Synchronized fun summary(id: String): String {
    prepareRoot()
    return resolve(id)?.let(::read)?.toString() ?: "null"
  }

  @Synchronized fun history(): String {
    prepareRoot()
    return JSONArray(folders().mapNotNull(::read)).toString()
  }

  @Synchronized fun saveEvaluation(id: String, payload: String) {
    val file = evaluationFile(finished(id))
    val evaluation = JSONObject(payload)
    check(listOf("sleepQuality", "wakeMood", "wakeEnergy").all { name ->
      val value = evaluation.get(name)
      value == JSONObject.NULL || value is Int && value in 1..5
    } && (evaluation.isNull("comment") || evaluation.get("comment") is String)) {
      "Évaluation invalide."
    }
    val output = file.startWrite()
    try {
      output.write(payload.encodeToByteArray())
      file.finishWrite(output)
    } catch (error: Exception) {
      file.failWrite(output)
      throw error
    }
  }

  @Synchronized fun remove(id: String) {
    check(finished(id).deleteRecursively()) { "Impossible de supprimer la session." }
  }
}
