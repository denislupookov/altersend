import { useState } from 'react'
import { buildJoinUrl } from '@altersend/domain'
import { QrImage } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { QRModal } from '../../../components'

const SIZE = 216

interface ShareQrProps {
  topic: string
  expiresAt: number | null
}

export function ShareQr({ topic, expiresAt }: ShareQrProps) {
  const { t } = useTranslation(['send'])
  const [isOpen, setIsOpen] = useState(false)

  if (!topic) {
    return (
      <div
        className='flex shrink-0 items-center justify-center rounded-2xl bg-background-subtle text-[12px] text-text-muted'
        style={{ width: SIZE, height: SIZE }}
      >
        {t('send:connection.generating')}
      </div>
    )
  }

  return (
    <>
      <button
        type='button'
        aria-label={t('send:connection.showQrLabel')}
        onClick={() => setIsOpen(true)}
        className='block shrink-0 cursor-pointer self-start overflow-hidden rounded-2xl border-none p-0'
      >
        <QrImage
          value={buildJoinUrl(topic, expiresAt)}
          size={SIZE}
          label={t('send:connection.qrCodeLabel')}
        />
      </button>
      <QRModal topic={topic} expiresAt={expiresAt} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
