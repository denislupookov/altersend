import { Share } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import {
  buildJoinCode,
  buildShareInvite,
  buildWebReceiveUrl,
  type Translate
} from '@altersend/domain'

export const webBaseUrl = process.env.EXPO_PUBLIC_WEB_URL

export interface SharedItems {
  fileCount: number
  textCount: number
  totalSize: number
}

export async function shareWebLink(
  t: Translate,
  link: string,
  items: SharedItems
): Promise<boolean> {
  await Clipboard.setStringAsync(link)
  const { action } = await Share.share({ message: buildShareInvite(t, { link, ...items }) })
  return action === Share.sharedAction
}

export async function copyWebLink(topic: string, expiresAt: number | null): Promise<void> {
  await Clipboard.setStringAsync(buildWebReceiveUrl(topic, webBaseUrl, expiresAt))
}

export async function copyJoinCode(topic: string, expiresAt: number | null): Promise<void> {
  await Clipboard.setStringAsync(buildJoinCode(topic, expiresAt))
}
