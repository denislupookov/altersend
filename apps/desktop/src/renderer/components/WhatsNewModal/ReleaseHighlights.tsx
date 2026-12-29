import { highlightsForPlatform, type ReleaseNote } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import updateSvg from '../../../../../../assets/update.svg'
import { HighlightList } from './HighlightList'
import { releasePlatform } from './releasePlatform'

interface ReleaseHighlightsProps {
  release: ReleaseNote
  version: string
}

export function ReleaseHighlights({ release, version }: ReleaseHighlightsProps) {
  const { t } = useTranslation(['common'])
  const highlights = highlightsForPlatform(release, releasePlatform())

  return (
    <div className='min-h-0 overflow-y-auto'>
      <div className='flex justify-center border-b border-border-strong bg-background-deep px-6 pt-5'>
        <img src={updateSvg} alt='' aria-hidden className='w-[190px]' />
      </div>

      <div className='px-7 pt-5'>
        <h2 className='m-0 text-[24px] font-title leading-tight text-text-primary'>
          {release.feature
            ? t('common:whatsNew.alsoNew')
            : t('common:whatsNew.heading', { version })}
        </h2>
        {!release.feature && (
          <p className='m-0 mt-1 text-[13px] text-text-muted'>
            {t('common:whatsNew.subtitle', { count: highlights.length })}
          </p>
        )}
      </div>

      <div className='px-7 pb-5 pt-4'>
        <HighlightList highlights={highlights} />
      </div>
    </div>
  )
}
