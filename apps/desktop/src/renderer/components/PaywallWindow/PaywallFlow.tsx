import { useEffect, useRef } from 'react'
import { Modal } from '@altersend/components'
import { PLAN_NAME, useAccount } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { accountAdapter } from '../../lifecycle/account'
import { ModalClose } from '../ModalClose'
import { useToast } from '../Toast'
import { CheckoutWaiting } from './CheckoutWaiting'
import { CodeEntry } from './CodeEntry'
import { Paywall } from './Paywall'
import { PurchaseSuccess } from './PurchaseSuccess'

interface PaywallFlowProps {
  isUpgrade: boolean
  onClose: () => void
  onUpgraded?: () => void
}

export function PaywallFlow({ isUpgrade, onClose, onUpgraded }: PaywallFlowProps) {
  const { t } = useTranslation(['settings', 'common'])
  const { show: showToast } = useToast()
  const model = useAccount(accountAdapter)
  const { phase, currentTier } = model
  const errorText = model.errorKey && t(model.errorKey)
  const isEntering = phase === 'entering'
  const isDone = phase === 'active' && (!isUpgrade || currentTier === 'max')
  const hasSeenSuccess = useRef(false)

  useEffect(() => {
    if (phase === 'success') hasSeenSuccess.current = true
  }, [phase])

  useEffect(() => {
    if (!isDone) return
    if (!hasSeenSuccess.current) {
      const plan = PLAN_NAME[currentTier ?? 'pro']
      showToast({ title: t('settings:account.successTitle', { plan }) })
    }
    onClose()
    onUpgraded?.()
  }, [currentTier, isDone, onClose, onUpgraded, showToast, t])

  const renderBody = () => {
    switch (phase) {
      case 'entering':
        return <CodeEntry model={model} errorText={errorText} />
      case 'approval':
      case 'waiting':
        return <CheckoutWaiting model={model} errorText={errorText} />
      case 'success':
        return <PurchaseSuccess model={model} />
      default:
        return <Paywall model={model} errorText={errorText} />
    }
  }

  const isPaywall = phase === 'paywall' || phase === 'active' || phase === 'ended'

  return (
    <Modal
      open
      size={isPaywall ? 'panel' : 'md'}
      title={isEntering ? t('settings:account.enterCodeTitle') : undefined}
      closeLabel={t('common:actions.close')}
      backLabel={t('settings:account.back')}
      onBack={isEntering ? model.showPaywall : undefined}
      onClose={onClose}
    >
      <div className='relative'>
        {renderBody()}
        {!isEntering && <ModalClose onClose={onClose} />}
      </div>
    </Modal>
  )
}
