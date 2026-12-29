import type { ReleaseHighlight } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'

interface HighlightListProps {
  highlights: ReleaseHighlight[]
}

export function HighlightList({ highlights }: HighlightListProps) {
  const { t } = useTranslation(['common'])

  return (
    <div className='flex flex-col gap-3.5'>
      {highlights.map((highlight) => (
        <div key={highlight.key} className='flex items-start gap-3'>
          <span className='mt-2 h-px w-3 shrink-0 bg-text-faint' />
          <div className='min-w-0'>
            <p className='m-0 text-[14px] font-semibold leading-tight text-text-primary'>
              {t(highlight.titleKey)}
            </p>
            <p className='m-0 mt-1 text-[13px] leading-tight text-text-muted'>
              {t(highlight.descriptionKey)}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
