import Foundation

struct InviteNotification {
  let title: String
  let body: String

  init?(userInfo: [AnyHashable: Any], directory: PushDirectory) {
    guard
      let encoded = userInfo["payload"] as? String,
      let payload = PushPayload(base64: encoded),
      let device = directory.devices[payload.topic.hexString]
    else { return nil }

    title = device.name
    guard
      let invite = SealedInvite(sealed: payload.sealed, keyHex: device.key),
      let items = InviteNotification.itemsLabel(for: invite, labels: directory.labels)
    else {
      body = directory.strings.bodyUnknown
      return
    }
    body = InviteNotification.body(items: items, invite: invite, strings: directory.strings)
  }

  private static func body(items: String, invite: SealedInvite, strings: PushDirectoryStrings)
    -> String
  {
    guard invite.totalSize > 0 else {
      return strings.bodyNoSize.replacingOccurrences(of: "{items}", with: items)
    }
    return strings.body
      .replacingOccurrences(of: "{items}", with: items)
      .replacingOccurrences(of: "{size}", with: FileSize.format(invite.totalSize))
  }

  private static func itemsLabel(for invite: SealedInvite, labels: PushDirectoryLabels) -> String? {
    if invite.fileCount > 0 && invite.textCount > 0 {
      return labels.items.label(at: invite.fileCount + invite.textCount)
    }
    if invite.textCount > 0 { return labels.texts.label(at: invite.textCount) }
    if invite.fileCount > 0 { return labels.files.label(at: invite.fileCount) }
    return nil
  }
}
