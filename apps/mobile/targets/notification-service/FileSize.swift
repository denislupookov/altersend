import Foundation

enum FileSize {
  static func format(_ bytes: Int) -> String {
    let value = Double(bytes)
    if bytes < 1024 { return "\(bytes) B" }
    if value < pow(1024, 2) { return String(format: "%.1f KB", value / 1024) }
    if value < pow(1024, 3) { return String(format: "%.1f MB", value / pow(1024, 2)) }
    return String(format: "%.1f GB", value / pow(1024, 3))
  }
}
