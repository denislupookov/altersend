import { useState } from 'react'
import { Modal } from '@altersend/components'
import { useSubscriptionStore } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { ModalClose } from '../ModalClose'
import { PaywallFlow } from '../PaywallWindow'
import { OnboardingFooter } from './OnboardingFooter'
import { ProIntroView } from './ProIntroView'
import { StepView } from './StepView'
import { onboardingSteps } from './steps'

const INTRO_INDEX = onboardingSteps.length
const PAYWALL_INDEX = INTRO_INDEX + 1
const PAGE_COUNT = PAYWALL_INDEX

interface OnboardingModalProps {
  open: boolean
  onFinish: () => void
}

export function OnboardingModal({ open, onFinish }: OnboardingModalProps) {
  const { t } = useTranslation(['onboarding', 'common'])
  const [index, setIndex] = useState(0)
  const isPro = useSubscriptionStore((state) => state.active)

  const isWelcome = index === 0
  const label = isWelcome ? t('common:actions.getStarted') : t('common:actions.continue')

  const back = () => setIndex((i) => i - 1)

  const next = () => {
    if (index === INTRO_INDEX && isPro) {
      onFinish()
      return
    }
    setIndex((i) => i + 1)
  }

  if (open && index === PAYWALL_INDEX) return <PaywallFlow isUpgrade={false} onClose={onFinish} />

  return (
    <Modal open={open} size='lg' closeLabel={t('common:actions.close')} onClose={onFinish}>
      <div className='relative flex h-[640px] max-h-[calc(100vh-48px)] flex-col'>
        <ModalClose onClose={onFinish} />

        <div className='flex min-h-0 flex-1 flex-col px-8 pt-12'>
          {index === INTRO_INDEX ? <ProIntroView /> : <StepView step={onboardingSteps[index]} />}
        </div>

        <OnboardingFooter
          index={index}
          pageCount={PAGE_COUNT}
          primary={{ label, onClick: next }}
          secondary={isWelcome ? undefined : { label: t('common:actions.back'), onClick: back }}
        />
      </div>
    </Modal>
  )
}
