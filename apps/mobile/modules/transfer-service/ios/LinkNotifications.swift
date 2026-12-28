import Foundation
import UserNotifications

final class LinkNotifications: NSObject, UNUserNotificationCenterDelegate {
  static let shared = LinkNotifications()
  private static let urlKey = "linkUrl"

  private var openedUrl: String?
  var onOpen: (() -> Void)?

  func listen() {
    let center = UNUserNotificationCenter.current()
    guard center.delegate == nil else { return }
    center.delegate = self
  }

  func requestPermission() async throws {
    _ = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
  }

  func show(title: String, body: String, url: String) async throws {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    content.userInfo = [Self.urlKey: url]

    let request = UNNotificationRequest(identifier: url, content: content, trigger: nil)
    try await UNUserNotificationCenter.current().add(request)
  }

  func takeOpenedUrl() -> String? {
    defer { openedUrl = nil }
    return openedUrl
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([])
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let info = response.notification.request.content.userInfo
    if let url = info[Self.urlKey] as? String {
      openedUrl = url
      onOpen?()
    }
    completionHandler()
  }
}
