import UserNotifications

final class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var original: UNNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    original = request.content
    guard
      let content = request.content.mutableCopy() as? UNMutableNotificationContent,
      let directory = PushDirectory.load(),
      let invite = InviteNotification(userInfo: request.content.userInfo, directory: directory)
    else {
      contentHandler(request.content)
      return
    }
    content.title = invite.title
    content.body = invite.body
    contentHandler(content)
  }

  override func serviceExtensionTimeWillExpire() {
    guard let contentHandler, let original else { return }
    contentHandler(original)
  }
}
