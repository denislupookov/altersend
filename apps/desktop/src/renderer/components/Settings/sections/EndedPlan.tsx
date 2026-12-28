import { Button, MenuGroup, MenuItem } from '@altersend/components'
import { useTranslation } from '@altersend/locales'

interface EndedPlanProps {
  plan: string
  lastDay: string | null
  onRenew: () => void
}

export function EndedPlan({ plan, lastDay, onRenew }: EndedPlanProps) {
  const { t } = useTranslation(['settings'])

  return (
    <MenuGroup>
      <MenuItem
        isLast
        label={t('settings:account.ended', { plan })}
        subtitle={
          lastDay
            ? t('settings:account.endedLinks', { date: lastDay })
            : t('settings:account.endedNoLinks')
        }
        trailing={
          <Button size='sm' onClick={onRenew}>
            {t('settings:account.renew')}
          </Button>
        }
      />
    </MenuGroup>
  )
}
