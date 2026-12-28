import { planTitle, type PlanTier, type SpaceSummary } from '@altersend/domain'
import { Button, MenuGroup, MenuItem, Spinner, UsageCard, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'

interface PlanUsageProps {
  tier: PlanTier
  summary: SpaceSummary
  period: string | undefined
}

export function PlanUsage({ tier, summary, period }: PlanUsageProps) {
  const { t } = useTranslation(['settings', 'common'])
  const { theme } = useTheme()
  const { space, load, reload } = summary
  const name = planTitle(tier)

  const renderSpaceState = () => {
    if (load === 'loading') return <Spinner size={16} color={theme.colors.colorTextMuted} />
    if (load === 'idle') return undefined
    return (
      <Button size='sm' variant='secondary' onClick={reload}>
        {t('common:actions.tryAgain')}
      </Button>
    )
  }

  if (!space && load === 'idle') {
    return (
      <MenuGroup>
        <MenuItem isLast label={name} value={period} />
      </MenuGroup>
    )
  }

  return (
    <UsageCard
      layout='column'
      used={summary.used}
      whole={summary.whole}
      share={space?.share ?? 0}
      tight={space?.isAlmostFull}
      note={summary.note}
    >
      <MenuItem label={name} value={period} />
      <MenuItem
        isLast
        label={t('settings:space.title')}
        value={space ? summary.free : undefined}
        trailing={renderSpaceState()}
      />
    </UsageCard>
  )
}
