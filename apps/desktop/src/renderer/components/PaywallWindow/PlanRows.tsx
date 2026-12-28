import { tierRows, usePlanSpace, type AccountModel } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { PlanRow } from './PlanRow'

export function PlanRows({ model }: { model: AccountModel }) {
  const { t } = useTranslation(['settings', 'send'])
  const space = usePlanSpace()
  const { offers, plan, currentTier: current } = model
  const rows = tierRows(t, { offers, plan, space, current })

  return (
    <div
      role='radiogroup'
      aria-label={t('send:keepOnline.yourPlan')}
      className='flex flex-col gap-2.5'
    >
      {rows.map((row) => (
        <PlanRow
          key={row.tier}
          row={row}
          isSelected={row.tier === model.tier && !row.isCurrent}
          onPress={() => model.chooseTier(row.tier)}
        />
      ))}
    </div>
  )
}
