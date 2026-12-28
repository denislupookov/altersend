import { Button, MenuGroup, MenuItem, useTheme } from '@altersend/components'
import { CrownIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface EndedPlanProps {
  plan: string
  lastDay: string | null
  onRenew: () => void
}

const ICON_SIZE = 19

export function EndedPlan({ plan, lastDay, onRenew }: EndedPlanProps) {
  const { t } = useTranslation(['settings'])
  const { theme } = useTheme()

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
        icon={<CrownIcon size={ICON_SIZE} color={theme.colors.colorTextSecondary} />}
        trailing={
          <Button size='sm' onClick={onRenew}>
            {t('settings:account.renew')}
          </Button>
        }
      />
    </MenuGroup>
  )
}
