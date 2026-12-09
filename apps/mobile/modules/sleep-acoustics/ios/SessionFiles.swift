import Foundation

final class SessionFiles {
  private struct Evaluation: Decodable {
    let sleepQuality: Int?
    let wakeMood: Int?
    let wakeEnergy: Int?
    let comment: String?
  }

  private let files = FileManager.default
  private let lock = NSLock()
  private var root: URL {
    files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("sleep-acoustics", isDirectory: true)
  }

  private func prepareRoot() throws {
    var directory = root
    try files.createDirectory(at: directory, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try directory.setResourceValues(values)

    let legacy = files.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("sleep-acoustics", isDirectory: true)
    let destination = directory.appendingPathComponent("legacy", isDirectory: true)
    if isFinished(legacy), !files.fileExists(atPath: destination.path) {
      try files.moveItem(at: legacy, to: destination)
    }
  }

  private func isFinished(_ folder: URL) -> Bool {
    files.fileExists(atPath: folder.appendingPathComponent("summary.json").path)
  }

  private func folders() throws -> [URL] {
    try files.contentsOfDirectory(at: root, includingPropertiesForKeys: [.isDirectoryKey])
      .filter { try $0.resourceValues(forKeys: [.isDirectoryKey]).isDirectory == true }
  }

  func newCapture() throws -> URL {
    try lock.withLock {
      try prepareRoot()
      // An unfinished capture has no playable WAV or completed summary.
      for folder in try folders() where !isFinished(folder) { try? files.removeItem(at: folder) }
      return root.appendingPathComponent(UUID().uuidString.lowercased(), isDirectory: true)
    }
  }

  private func resolve(_ id: String) -> URL? {
    guard id == "legacy" || UUID(uuidString: id)?.uuidString.lowercased() == id else { return nil }
    let folder = root.appendingPathComponent(id, isDirectory: true)
    return isFinished(folder) ? folder : nil
  }

  private func requireFinished(_ id: String) throws -> URL {
    try prepareRoot()
    guard let folder = resolve(id) else { throw acousticsError("Enregistrement introuvable.") }
    return folder
  }

  func finished(_ id: String) throws -> URL {
    try lock.withLock { try requireFinished(id) }
  }

  private func read(_ folder: URL) throws -> [String: Any]? {
    let summary = folder.appendingPathComponent("summary.json")
    guard isFinished(folder) else { return nil }
    guard var night = try JSONSerialization.jsonObject(with: Data(contentsOf: summary)) as? [String: Any],
          let duration = night["duration"] as? Double else {
      throw acousticsError("Impossible de lire la session.")
    }
    let estimatedTimes = night["startedAt"] == nil || night["endedAt"] == nil
    if estimatedTimes {
      let wav = folder.appendingPathComponent("recording.wav")
      let wavDate = try? wav.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
      let summaryDate = try summary.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
      guard let date = wavDate ?? summaryDate else { throw acousticsError("Date de capture indisponible.") }
      let end = date.timeIntervalSince1970 * 1000
      night["startedAt"] = end - duration * 1000
      night["endedAt"] = end
    }
    let evaluation = folder.appendingPathComponent("evaluation.json")
    night["id"] = folder.lastPathComponent
    night["estimatedTimes"] = estimatedTimes
    night["evaluation"] = files.fileExists(atPath: evaluation.path)
      ? try JSONSerialization.jsonObject(with: Data(contentsOf: evaluation)) : NSNull()
    return night
  }

  func summary(_ id: String) throws -> String {
    try lock.withLock {
      try prepareRoot()
      guard let folder = resolve(id), let night = try read(folder) else { return "null" }
      return String(decoding: try JSONSerialization.data(withJSONObject: night), as: UTF8.self)
    }
  }

  func history() throws -> String {
    try lock.withLock {
      try prepareRoot()
      let nights = try folders().compactMap(read)
      return String(decoding: try JSONSerialization.data(withJSONObject: nights), as: UTF8.self)
    }
  }

  func saveEvaluation(_ id: String, payload: String) throws {
    try lock.withLock {
      let folder = try requireFinished(id)
      let data = Data(payload.utf8)
      let evaluation = try JSONDecoder().decode(Evaluation.self, from: data)
      guard [evaluation.sleepQuality, evaluation.wakeMood, evaluation.wakeEnergy]
        .compactMap({ $0 }).allSatisfy({ (1...5).contains($0) }) else {
        throw acousticsError("Évaluation invalide.")
      }
      try data.write(to: folder.appendingPathComponent("evaluation.json"), options: .atomic)
    }
  }

  func remove(_ id: String) throws {
    try lock.withLock { try files.removeItem(at: requireFinished(id)) }
  }
}
