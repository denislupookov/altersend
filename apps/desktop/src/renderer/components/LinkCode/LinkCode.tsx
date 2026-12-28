import { buildJoinCode, buildJoinUrl } from '@altersend/domain'
import { QrImage, ShareCode } from '@altersend/components'
import { useTranslation } from '@altersend/locales'

interface LinkCodeProps {
  topic: string
  expiresAt: number
  isCodeCopied: boolean
  isLinkCopied: boolean
  onCopyCode: () => void
  onCopyLink: () => void
}

const QR_SIZE = 232

export function LinkCode({
  topic,
  expiresAt,
  isCodeCopied,
  isLinkCopied,
  onCopyCode,
  onCopyLink
}: LinkCodeProps) {
  const { t } = useTranslation(['send', 'common'])

  return (
    <div className='flex flex-col items-center gap-5 px-4 pb-4 pt-2'>
      <div className='overflow-hidden rounded-[18px]'>
        <QrImage
          value={buildJoinUrl(topic, expiresAt)}
          size={QR_SIZE}
          label={t('send:connection.qrCodeLabel')}
        />
      </div>
      <ShareCode
        code={buildJoinCode(topic, expiresAt)}
        copyLabel={t('send:share.copyCode')}
        linkLabel={t('send:links.copyLink')}
        copiedLabel={t('common:actions.copied')}
        isCodeCopied={isCodeCopied}
        isLinkCopied={isLinkCopied}
        hasTooltips
        onCopyCode={onCopyCode}
        onLink={onCopyLink}
      />
    </div>
  )
}
