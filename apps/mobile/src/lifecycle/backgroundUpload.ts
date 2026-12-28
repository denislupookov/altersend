import { useSyncExternalStore } from 'react'
import { AppState, Platform } from 'react-native'
import {
  isUploading,
  pauseLinkUpload,
  uploadPercent,
  useLinksStore,
  type LinkUpload
} from '@altersend/domain'
import { translate } from '@altersend/locales'
import { onBackgroundRefused, showLinkNotification } from '@/modules/transfer-service'
import { captureIn } from '../sentry'
import { getChannelName } from './backgroundTransferNotification'
import { buildLinkUrl } from './linkUrl'

const IOS_CONTINUED_TASK_VERSION = 26

const isTooOld =
  Platform.OS === 'ios' &&
  Number.parseInt(String(Platform.Version), 10) < IOS_CONTINUED_TASK_VERSION

let isRefused = false
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useMustStayOpen(): boolean {
  const refused = useSyncExternalStore(subscribe, () => isRefused)
  return isTooOld || refused
}

export function watchBackgroundRefusals(): () => void {
  return onBackgroundRefused(() => {
    isRefused = true
    for (const listener of listeners) listener()
  })
}

function announcePaused(upload: LinkUpload): void {
  showLinkNotification(
    translate('common:backgroundTransfer.finishLink'),
    translate('send:keepOnline.paused', { percent: uploadPercent(upload) }),
    buildLinkUrl('resume', upload.topic),
    getChannelName()
  ).catch(captureIn('backgroundUpload'))
}

export async function pauseUploadInBackground(): Promise<void> {
  if (AppState.currentState === 'active') return
  const upload = Object.values(useLinksStore.getState().uploads).find(({ phase }) =>
    isUploading(phase)
  )
  if (!upload) return
  announcePaused(upload)
  await pauseLinkUpload(upload.topic)
}
