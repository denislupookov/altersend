import * as Clipboard from 'expo-clipboard'
import {
  getShareLink,
  useCopiedFlag,
  useSubscriptionStore,
  type KeepOnlineViewModel,
  type ShareViewModel
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { shareWebLink, webBaseUrl } from '@/src/api/webLink'
import { useToast } from '@/src/components/Toast'
import { captureIn } from '@/src/sentry'

const CODE_ID = 'share-code'
const LINK_ID = 'share-link'

export interface ShareLinkModel {
  code: string
  needsPro: boolean
  isCodeCopied: boolean
  isLinkCopied: boolean
  copyCode: () => void
  sendLink: () => void
}

export function useShareLink(vm: ShareViewModel, keep: KeepOnlineViewModel): ShareLinkModel {
  const { t } = useTranslation(['send', 'common'])
  const toast = useToast()
  const isPro = useSubscriptionStore((state) => state.active)
  const { copiedId, flashCopied } = useCopiedFlag()
  const { code, link, needsPro } = getShareLink({
    topic: vm.topic,
    totalSize: vm.totalSize,
    isPro,
    expiresAt: keep.expiresAt,
    baseUrl: webBaseUrl
  })
  const mustStay = !keep.isOnline && vm.phase === 'waiting'

  const copyCode = () => {
    if (!code) return
    Clipboard.setStringAsync(code)
      .then(() => {
        flashCopied(CODE_ID)
        toast.show({
          title: t('send:share.codeCopied'),
          hint: mustStay ? t('send:share.keepOpen') : undefined
        })
      })
      .catch(captureIn('copyShareCode'))
  }

  const openShareSheet = async () => {
    const wasSent = await shareWebLink(t, link, {
      fileCount: vm.files.length,
      textCount: vm.texts.length,
      totalSize: vm.totalSize
    })
    flashCopied(LINK_ID)
    if (wasSent) {
      if (mustStay) toast.show({ title: t('send:share.keepOpen') })
      return
    }
    toast.show({ title: mustStay ? t('send:share.copiedKeepOpen') : t('send:links.copied') })
  }

  const sendLink = () => {
    if (!link) return
    openShareSheet().catch(captureIn('shareLink'))
  }

  return {
    code,
    needsPro,
    isCodeCopied: copiedId === CODE_ID,
    isLinkCopied: copiedId === LINK_ID,
    copyCode,
    sendLink
  }
}
