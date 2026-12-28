import UIKit

final class BackgroundAssertion {
  private static let wrapUpSeconds: TimeInterval = 3

  private var taskId: UIBackgroundTaskIdentifier = .invalid
  private let onExpire: () -> Void

  init(onExpire: @escaping () -> Void) {
    self.onExpire = onExpire
  }

  var isHeld: Bool {
    taskId != .invalid
  }

  func begin() {
    guard taskId == .invalid else { return }

    taskId = UIApplication.shared.beginBackgroundTask(withName: "AlterSend.transfer") { [weak self] in
      self?.expire()
    }
  }

  func end() {
    guard taskId != .invalid else { return }

    let finished = taskId
    taskId = .invalid
    UIApplication.shared.endBackgroundTask(finished)
  }

  static func wrapUp() {
    var wrapUpId: UIBackgroundTaskIdentifier = .invalid
    let finish = {
      guard wrapUpId != .invalid else { return }
      UIApplication.shared.endBackgroundTask(wrapUpId)
      wrapUpId = .invalid
    }
    wrapUpId = UIApplication.shared.beginBackgroundTask(
      withName: "AlterSend.wrapUp",
      expirationHandler: finish
    )
    DispatchQueue.main.asyncAfter(deadline: .now() + wrapUpSeconds, execute: finish)
  }

  private func expire() {
    guard taskId != .invalid else { return }

    onExpire()
    DispatchQueue.main.asyncAfter(deadline: .now() + Self.wrapUpSeconds) { [self] in
      end()
    }
  }
}
