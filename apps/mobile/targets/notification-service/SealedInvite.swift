import CryptoKit
import Foundation

struct SealedInvite {
  let fileCount: Int
  let textCount: Int
  let totalSize: Int

  init?(sealed: Data, keyHex: String) {
    guard
      let key = Data(hexString: keyHex),
      let box = try? ChaChaPoly.SealedBox(combined: sealed),
      let plain = try? ChaChaPoly.open(box, using: SymmetricKey(data: key)),
      let json = try? JSONSerialization.jsonObject(with: plain) as? [String: Any],
      json["type"] as? String == "invite"
    else { return nil }
    fileCount = json["fileCount"] as? Int ?? 0
    textCount = json["textCount"] as? Int ?? 0
    totalSize = json["totalSize"] as? Int ?? 0
  }
}
