import { Button } from '@altersend/components'
import { PLAN_NAME } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { openPaywall } from '../../../components'

interface RoomFooterProps {
  canUpgrade: boolean
  onClose: () => void
  onUpgraded: () => void
}

export function RoomFooter({ canUpgrade, onClose, onUpgraded }: RoomFooterProps) {
  const { t } = useTranslation(['common', 'settings'])

  const upgrade = () => {
    onClose()
    openPaywall({ isUpgrade: true, onUpgraded })
  }

  if (!canUpgrade) {
    return (
      <div className='flex justify-end pt-4'>
        <Button size='sm' onClick={onClose}>
          {t('common:actions.close')}
        </Button>
      </div>
    )
  }

  return (
    <div className='flex justify-end gap-2 pt-4'>
      <Button size='sm' variant='secondary' onClick={onClose}>
        {t('common:actions.cancel')}
      </Button>
      <Button size='sm' onClick={upgrade}>
        {t('settings:account.upgradeToPlan', { plan: PLAN_NAME.max })}
      </Button>
    </div>
  )
}
