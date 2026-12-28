import { useState } from 'react'
import { WEB_LINK_MAX_LABEL } from '@altersend/domain'
import { ShareCode } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { ConfirmDialog, openPaywall } from '../../../components'
import type { CopyShareLink } from './useCopyShareLink'

export function ShareCodeField({
  code,
  needsPro,
  isCodeCopied,
  isLinkCopied,
  copyCode,
  copyLink
}: CopyShareLink) {
  const { t } = useTranslation(['send', 'common', 'settings'])
  const [isOffering, setIsOffering] = useState(false)

  const getPro = () => {
    setIsOffering(false)
    openPaywall()
  }

  return (
    <div>
      <ShareCode
        code={code || t('send:connection.placeholder')}
        copyLabel={t('send:share.copyCode')}
        linkLabel={t('send:links.copyLink')}
        copiedLabel={t('common:actions.copied')}
        isCodeCopied={isCodeCopied}
        isLinkCopied={isLinkCopied}
        hasTooltips
        onCopyCode={copyCode}
        onLink={needsPro ? () => setIsOffering(true) : copyLink}
      />
      <ConfirmDialog
        open={isOffering}
        title={t('send:share.webLimitTitle', { limit: WEB_LINK_MAX_LABEL })}
        message={t('send:share.webLimitBody')}
        confirmLabel={t('settings:account.getPro')}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={getPro}
        onCancel={() => setIsOffering(false)}
      />
    </div>
  )
}
