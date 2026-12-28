import type { TierRow } from '@altersend/domain'
import './paywall.css'

interface PlanRowProps {
  row: TierRow
  isSelected: boolean
  onPress: () => void
}

export function PlanRow({ row, isSelected, onPress }: PlanRowProps) {
  return (
    <button
      type='button'
      role='radio'
      aria-checked={isSelected}
      disabled={row.isCurrent}
      onClick={onPress}
      className={`plan-row ${isSelected ? 'is-selected' : ''}`}
    >
      <span className='min-w-0 flex-1'>
        <span className='block text-[15px] font-semibold leading-5 text-text-primary'>
          {row.name}
        </span>
        {row.note ? (
          <span className='block text-[13px] leading-[18px] text-text-muted'>{row.note}</span>
        ) : null}
      </span>
      {row.price ? (
        <span className='shrink-0 text-right'>
          <span className='block text-[15px] font-semibold leading-5 tabular-nums text-text-primary'>
            {row.price}
          </span>
          <span className='block text-[13px] leading-[18px] text-text-muted'>{row.period}</span>
        </span>
      ) : null}
      {row.isCurrent ? null : <span className='plan-radio' />}
    </button>
  )
}
