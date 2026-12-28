import { Button } from '@altersend/components'
import { paywallText, planBenefits, upgradeNote, usePlanSpace } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { HeroBackdrop } from '../HeroBackdrop'
import { Benefits } from './Benefits'
import { BillingTabs } from './BillingTabs'
import { PlanRows } from './PlanRows'
import type { AccountPhaseProps } from './types'

const HEIGHT = 500

export function Paywall({ model, errorText }: AccountPhaseProps) {
  const { t, i18n } = useTranslation(['settings', 'send'])
  const isMember = model.currentTier !== null
  const text = paywallText(t, model.tier, isMember)
  const benefits = planBenefits(t, model.tier, usePlanSpace())
  const language = i18n.resolvedLanguage ?? i18n.language
  const note = model.canUpgrade ? upgradeNote(model.subscription, t, language) : null
  const isBlocked = isMember && !model.canUpgradeNow
  const problem = isBlocked ? null : errorText

  return (
    <div className='grid grid-cols-2' style={{ minHeight: HEIGHT }}>
      <div className='flex flex-col p-10'>
        <h2 className='m-0 text-[30px] font-title leading-9 tracking-[-0.7px] text-text-primary'>
          {text.title}
        </h2>
        <p className='m-0 mt-2 text-[15px] leading-[21px] text-text-secondary'>{text.lead}</p>
        <div className='mt-8 flex-1'>
          <Benefits items={benefits} />
        </div>
        {problem ? (
          <p className='m-0 mt-6 text-[13px] leading-[18px] text-text-danger'>{problem}</p>
        ) : null}
        {note ? (
          <p className='m-0 mt-6 text-[13px] leading-[18px] text-text-secondary'>{note}</p>
        ) : null}
        <div className={problem || note ? 'mt-3' : 'mt-8'}>
          <Button
            size='lg'
            width='full'
            loading={model.busy}
            disabled={isBlocked}
            onClick={model.startUpgrade}
          >
            {text.button}
          </Button>
        </div>
      </div>

      <div className='relative flex flex-col justify-center overflow-hidden border-0 border-l border-solid border-border-primary px-8 py-10'>
        <HeroBackdrop height={HEIGHT} />
        <div className='relative flex flex-col gap-4'>
          {model.isYearlyOnly ? null : <BillingTabs model={model} />}
          <PlanRows model={model} />
          {isMember ? null : (
            <div className='flex justify-center'>
              <Button size='sm' variant='ghost' disabled={model.busy} onClick={model.showEntry}>
                {t('settings:account.haveCodeLink')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
