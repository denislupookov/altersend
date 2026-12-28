import { router } from 'expo-router'
import {
  loadHeldUploads,
  resumeLinkUpload,
  transferStore,
  whenTransferReady
} from '@altersend/domain'
import { captureIn } from '../sentry'
import type { LinkUrl } from './linkUrl'

export function openLinks(topic?: string): void {
  if (router.canDismiss()) router.dismissAll()
  router.navigate({ pathname: '/links', params: topic ? { topic } : {} })
}

async function resume(topic: string): Promise<void> {
  await whenTransferReady()
  await loadHeldUploads()
  await resumeLinkUpload(topic)
}

export function followLinkUrl({ action, topic }: LinkUrl): void {
  const isShared = transferStore.getState().topic === topic
  if (action === 'resume') resume(topic).catch(captureIn('followLinkUrl'))
  if (!isShared) openLinks(topic)
}
