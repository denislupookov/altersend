import type { ComponentType } from 'react'
import type { ReleaseFeature, ReleaseFeatureKey } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { HeroBackdrop } from '../HeroBackdrop'
import { KeepOnlinePicture } from './KeepOnlinePicture'

interface FeatureNewsProps {
  feature: ReleaseFeature
  isPro: boolean
}

const PICTURES: Record<ReleaseFeatureKey, ComponentType> = {
  keepOnline: KeepOnlinePicture
}

export function FeatureNews({ feature, isPro }: FeatureNewsProps) {
  const { t } = useTranslation(['common'])
  const Picture = PICTURES[feature.key]

  return (
    <>
      <div className='shrink-0 px-7 pb-6 pt-[26px]'>
        <h2 className='m-0 pr-9 text-[23px] font-title leading-[30px] tracking-[-0.02em] text-text-primary'>
          {t(feature.titleKey)}
        </h2>
        <p className='m-0 mt-4 text-[15px] leading-[21px] text-text-secondary'>
          {t(isPro ? feature.descriptionKey : feature.freeDescriptionKey)}
        </p>
      </div>

      <div
        inert
        aria-hidden
        className='relative flex min-h-0 shrink basis-[288px] flex-col items-center justify-center-safe overflow-hidden border-t border-border-primary'
      >
        <HeroBackdrop />
        <Picture />
      </div>
    </>
  )
}
