import Foundation

struct PushPayload {
  let version: UInt64
  let sealed: Data
  let topic: Data

  init?(base64: String) {
    guard let data = Data(base64Encoded: base64) else { return nil }
    var reader = CompactReader(data: data)
    guard
      let version = reader.uint(),
      let sealed = reader.buffer(),
      let topic = reader.buffer()
    else { return nil }
    self.version = version
    self.sealed = sealed
    self.topic = topic
  }
}
