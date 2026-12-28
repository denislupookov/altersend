import { Button } from '@altersend/components'
import { CloseIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface ModalCloseProps {
  onClose: () => void
}

export function ModalClose({ onClose }: ModalCloseProps) {
  const { t } = useTranslation(['common'])

  return (
    <div className='absolute right-4 top-4 z-10'>
      <Button
        size='sm'
        variant='ghost'
        iconOnly
        aria-label={t('common:actions.close')}
        icon={<CloseIcon size={16} />}
        onClick={onClose}
      />
    </div>
  )
}
