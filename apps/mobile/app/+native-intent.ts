import { isPairUrl } from '@altersend/domain'
import { getShareExtensionKey } from 'expo-share-intent'
import { parseLinkUrl } from '../src/lifecycle/linkUrl'
import { isPushInviteUrl } from '../src/lifecycle/pushInviteLink'

const JOIN_PATH = /(?:\/join\/|\/r[/#])[a-fA-F0-9]{64}/

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) {
      return '/'
    }
    if (isPushInviteUrl(path)) {
      return '/'
    }
    if (isPairUrl(path) || parseLinkUrl(path)) {
      return null
    }
    if (JOIN_PATH.test(path)) {
      return '/receive'
    }
    return path
  } catch {
    return '/'
  }
}
