import Foundation

struct PushDirectory: Decodable {
  static let appGroup = "group.com.altersend.mobile"
  static let filename = "push-directory.json"

  let strings: PushDirectoryStrings
  let labels: PushDirectoryLabels
  let devices: [String: PushDirectoryDevice]

  static func load() -> PushDirectory? {
    guard
      let container = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: appGroup),
      let data = try? Data(contentsOf: container.appendingPathComponent(filename))
    else { return nil }
    return decode(data)
  }

  static func decode(_ data: Data) -> PushDirectory? {
    try? JSONDecoder().decode(PushDirectory.self, from: data)
  }
}
