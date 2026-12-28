import { ShareCode } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import type { ShareLinkModel } from './useShareLink'

interface ShareCodeFieldProps {
  share: ShareLinkModel
  onAskPro: () => void
}

export function ShareCodeField({ share, onAskPro }: ShareCodeFieldProps) {
  const { t } = useTranslation(['send', 'common'])

  return (
    <ShareCode
      code={share.code || t('send:connection.placeholder')}
      copyLabel={t('send:share.copyCode')}
      linkLabel={t('send:connection.shareLink')}
      copiedLabel={t('common:actions.copied')}
      isCodeCopied={share.isCodeCopied}
      isLinkCopied={share.isLinkCopied}
      onCopyCode={share.copyCode}
      onLink={share.needsPro ? onAskPro : share.sendLink}
    />
  )
}
