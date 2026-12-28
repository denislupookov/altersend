import { highlightsForPlatform, type ReleaseNote } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import updateSvg from '../../../../../../assets/update.svg'

interface ReleaseHighlightsProps {
  release: ReleaseNote
  version: string
}

export function ReleaseHighlights({ release, version }: ReleaseHighlightsProps) {
  const { t } = useTranslation(['common'])
  const highlights = highlightsForPlatform(release, 'desktop')

  return (
    <div className='min-h-0 overflow-y-auto'>
      <div className='flex justify-center border-b border-border-strong bg-background-deep px-6 pt-5'>
        <img src={updateSvg} alt='' aria-hidden className='w-[190px]' />
      </div>

      <div className='px-7 pt-5'>
        <h2 className='m-0 text-[24px] font-title leading-tight text-text-primary'>
          {t('common:whatsNew.heading', { version })}
        </h2>
        <p className='m-0 mt-1 text-[13px] text-text-muted'>
          {t('common:whatsNew.subtitle', { count: highlights.length })}
        </p>
      </div>

      <div className='flex flex-col gap-3.5 px-7 pb-5 pt-4'>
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
    </div>
  )
}
