import Foundation

struct CompactReader {
  private let bytes: [UInt8]
  private var offset = 0

  init(data: Data) {
    bytes = [UInt8](data)
  }

  mutating func uint() -> UInt64? {
    guard offset < bytes.count else { return nil }
    let first = bytes[offset]
    offset += 1
    switch first {
    case 0xfd: return littleEndian(byteCount: 2)
    case 0xfe: return littleEndian(byteCount: 4)
    case 0xff: return littleEndian(byteCount: 8)
    default: return UInt64(first)
    }
  }

  mutating func buffer() -> Data? {
    guard let length = uint(), length > 0, length <= UInt64(bytes.count - offset) else {
      return nil
    }
    let end = offset + Int(length)
    let slice = Data(bytes[offset..<end])
    offset = end
    return slice
  }

  private mutating func littleEndian(byteCount: Int) -> UInt64? {
    guard offset + byteCount <= bytes.count else { return nil }
    var value: UInt64 = 0
    for index in 0..<byteCount {
      value |= UInt64(bytes[offset + index]) << (8 * index)
    }
    offset += byteCount
    return value
  }
}
