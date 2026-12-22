extension Array where Element == String {
  func label(at count: Int) -> String? {
    guard count > 0, count < self.count else { return nil }
    return self[count]
  }
}
