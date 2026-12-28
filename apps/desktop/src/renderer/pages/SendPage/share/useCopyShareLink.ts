import { useEffect, useRef } from 'react'
import {
  getShareLink,
  useCopiedFlag,
  useSubscriptionStore,
  type KeepOnlineViewModel,
  type ShareViewModel
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { webBaseUrl } from '../../../api/webLink'
import { useToast } from '../../../components'
import { captureException } from '../../../sentry'

const CODE_ID = 'share-code'
const LINK_ID = 'share-link'
const TOAST_MS = 2500

export interface CopyShareLink {
  code: string
  needsPro: boolean
  isCodeCopied: boolean
  isLinkCopied: boolean
  copyCode: () => void
  copyLink: () => void
}

function isCopyShortcut(event: KeyboardEvent): boolean {
  return (event.metaKey || event.ctrlKey) && event.key === 'c' && !getSelection()?.toString()
}

function isBusyElsewhere(): boolean {
  const { activeElement } = document
  return (
    activeElement instanceof HTMLInputElement ||
    activeElement instanceof HTMLTextAreaElement ||
    document.querySelector('[aria-modal="true"]') !== null
  )
}

export function useCopyShareLink(vm: ShareViewModel, keep: KeepOnlineViewModel): CopyShareLink {
  const { t } = useTranslation(['send'])
  const toast = useToast()
  const isPro = useSubscriptionStore((state) => state.active)
  const { copiedId, flashCopied } = useCopiedFlag()
  const { topic, totalSize } = vm
  const { code, link, needsPro } = getShareLink({
    topic,
    totalSize,
    isPro,
    expiresAt: keep.expiresAt,
    baseUrl: webBaseUrl
  })

  const copy = (id: string, value: string, title: string) => {
    if (!value) return
    navigator.clipboard
      .writeText(value)
      .then(() => {
        flashCopied(id)
        toast.show({
          title,
          hint: keep.isOnline ? undefined : t('send:share.keepOpen'),
          durationMs: TOAST_MS
        })
      })
      .catch((error: unknown) => captureException(error, 'copyShareCode'))
  }

  const copyCode = () => copy(CODE_ID, code, t('send:share.codeCopied'))
  const copyLink = () => copy(LINK_ID, link, t('send:links.copied'))

  const copyRef = useRef(copyCode)
  copyRef.current = copyCode

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isCopyShortcut(event) || isBusyElsewhere()) return
      event.preventDefault()
      copyRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return {
    code,
    needsPro,
    isCodeCopied: copiedId === CODE_ID,
    isLinkCopied: copiedId === LINK_ID,
    copyCode,
    copyLink
  }
}
