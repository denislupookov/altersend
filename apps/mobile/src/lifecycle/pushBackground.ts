import { getApps } from '@react-native-firebase/app'
import {
  getMessaging,
  setBackgroundMessageHandler,
  type RemoteMessage
} from '@react-native-firebase/messaging'
import { Platform } from 'react-native'
import {
  composeInviteText,
  decodePushPayload,
  parseInviteCounts,
  type PushDirectory,
  type PushInviteText
} from '@altersend/domain'
import { openSealedInvite, showInviteNotification } from '@/modules/transfer-service'
import { readPushDirectory } from './pushDirectory'
import { pushInviteUrl } from './pushInviteLink'

const FALLBACK_TEXT: PushInviteText = {
  title: 'AlterSend',
  body: 'A paired device wants to send you something. Tap to receive.'
}
const FALLBACK_CHANNEL = 'Incoming files'

async function inviteText(
  directory: PushDirectory,
  payload: string
): Promise<PushInviteText | null> {
  const decoded = decodePushPayload(payload)
  const device = decoded ? directory.devices[decoded.topic] : undefined
  if (!decoded || !device) return null
  try {
    const invite = await openSealedInvite(device.key, decoded.sealed)
    return composeInviteText(directory, device.name, parseInviteCounts(invite))
  } catch (err) {
    console.warn('pushBackground: could not read the invite', err)
    return { title: device.name, body: directory.strings.bodyUnknown }
  }
}

async function showPushInvite(message: RemoteMessage): Promise<void> {
  const payload = message.data?.payload
  if (typeof payload !== 'string') return
  const directory = readPushDirectory()
  const text = (directory ? await inviteText(directory, payload) : null) ?? FALLBACK_TEXT
  await showInviteNotification(
    text.title,
    text.body,
    pushInviteUrl(payload),
    directory?.strings.channel ?? FALLBACK_CHANNEL
  )
}

export function registerBackgroundPushHandler(): void {
  if (Platform.OS !== 'android' || getApps().length === 0) return
  setBackgroundMessageHandler(getMessaging(), showPushInvite)
}
