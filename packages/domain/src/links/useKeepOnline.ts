import { useMemo } from 'react'
import type { SeedExpiryDays } from '@altersend/core'
import { useSubscriptionStore } from '../account/runtime/store'
import type { Translate } from '../i18n'
import {
  cancelLinkUpload,
  deleteLink,
  keepLinkOnline,
  keepLinkOnlineIfItFits,
  retryLinkUpload
} from './linkCommands'
import { formatLinkDay, formatLinkWeekday } from './linkDates'
import {
  getKeepOnline,
  isLinkOnline,
  isUploading,
  type KeepOnlinePhase,
  type LinkFailure
} from './linkState'
import { useLinksStore } from './linksStore'
import { uploadNote, uploadProgressText } from './uploadText'
import { useCanKeepOnline } from './useCanKeepOnline'

export interface KeepOnlineOptions {
  topic: string
  totalSize: number
  mustStayOpen: boolean
}

export interface KeepOnlineViewModel {
  isAvailable: boolean
  isLocked: boolean
  isOnline: boolean
  isUploading: boolean
  canStart: boolean
  phase: KeepOnlinePhase
  percent: number
  expiresAt: number | null
  isFailed: boolean
  detail: string
  value: string
  retryLabel: string | null
  progressText: string
  progressNote: string
  onlineText: string
  start: (days: SeedExpiryDays) => Promise<void>
  startIfItFits: () => Promise<boolean>
  retry: () => Promise<void>
  cancel: () => Promise<void>
  remove: () => Promise<boolean>
}

const FAILURE_COPY: Record<LinkFailure, string> = {
  notPro: 'send:keepOnline.proEnded',
  overQuota: 'send:keepOnline.noSpace',
  uploadFailed: 'send:keepOnline.stopped',
  deleteFailed: 'send:keepOnline.deleteFailed'
}

export function useKeepOnline(
  t: Translate,
  language: string,
  { topic, totalSize, mustStayOpen }: KeepOnlineOptions
): KeepOnlineViewModel {
  const links = useLinksStore()
  const { phase, percent, expiresAt, failure } = useMemo(
    () => getKeepOnline(links, topic),
    [links, topic]
  )
  const isPro = useSubscriptionStore((s) => s.active)
  const isSupported = useCanKeepOnline()

  const isOnline = isLinkOnline(phase)
  const isBusy = isUploading(phase)
  const isLocked = !isPro && phase === 'off'
  const isStopped = phase === 'off' && failure === 'uploadFailed' && !isLocked

  const detail = (): string => {
    switch (phase) {
      case 'waiting':
        return t('send:keepOnline.waiting', { percent })
      case 'uploading':
        return mustStayOpen
          ? t('send:keepOnline.uploadingStay', { percent })
          : t('send:keepOnline.uploading', { percent })
      case 'paused':
        return failure === 'notPro'
          ? t(FAILURE_COPY.notPro)
          : t('send:keepOnline.paused', { percent })
      case 'deleting':
        return t('send:keepOnline.deleting')
      default:
        if (failure) return t(FAILURE_COPY[failure])
        return isOnline ? t('send:keepOnline.onHint') : t('send:keepOnline.offHint')
    }
  }

  const value = (): string => {
    if (isLocked) return t('send:peer.pro')
    if (expiresAt === null) return t('send:keepOnline.off')
    return t('send:keepOnline.until', { date: formatLinkDay(expiresAt, language) })
  }

  const retryLabel = (): string | null => {
    if (phase === 'paused') return t('send:keepOnline.resume')
    return isStopped ? t('common:actions.tryAgain') : null
  }

  return {
    isAvailable: isSupported && Boolean(topic),
    isLocked,
    isOnline,
    isUploading: isBusy,
    canStart: phase === 'off' && !isLocked,
    phase,
    percent,
    expiresAt,
    isFailed: failure !== null && !isBusy,
    detail: detail(),
    value: value(),
    retryLabel: retryLabel(),
    progressText: uploadProgressText(t, totalSize, percent),
    progressNote: uploadNote(t, phase, mustStayOpen),
    onlineText:
      expiresAt === null
        ? ''
        : t('send:keepOnline.onlineBody', { date: formatLinkWeekday(expiresAt, language) }),
    start: keepLinkOnline,
    startIfItFits: () => keepLinkOnlineIfItFits(topic),
    retry: () => retryLinkUpload(topic),
    cancel: () => cancelLinkUpload(topic),
    remove: () => deleteLink({ topic })
  }
}
