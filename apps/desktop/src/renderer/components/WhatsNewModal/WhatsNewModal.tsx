import { Button, Modal } from '@altersend/components'
import { useSubscriptionStore, type ReleaseNote } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { ModalClose } from '../ModalClose'
import { openPaywall } from '../PaywallWindow'
import { FeatureNews } from './FeatureNews'
import { ReleaseHighlights } from './ReleaseHighlights'

interface WhatsNewModalProps {
  release: ReleaseNote | null
  version: string
  open: boolean
  onClose: () => void
}

export function WhatsNewModal({ release, version, open, onClose }: WhatsNewModalProps) {
  const { t } = useTranslation(['common', 'settings'])
  const isPro = useSubscriptionStore((s) => s.active)

  if (!release) return null

  const getPro = () => {
    onClose()
    openPaywall()
  }

  return (
    <Modal closeLabel={t('common:actions.close')} open={open} size='lg' onClose={onClose}>
      <div className='relative flex max-h-[calc(100vh-48px)] flex-col'>
        <ModalClose onClose={onClose} />

        {release.feature ? (
          <FeatureNews feature={release.feature} isPro={isPro} />
        ) : (
          <ReleaseHighlights release={release} version={version} />
        )}

        <div className='flex shrink-0 justify-end gap-2 border-t border-border-primary px-7 py-3.5'>
          {release.feature && !isPro && (
            <Button variant='secondary' size='md' onClick={getPro}>
              {t('settings:account.getPro')}
            </Button>
          )}
          <Button variant='light' size='md' onClick={onClose}>
            {t('common:actions.continue')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
