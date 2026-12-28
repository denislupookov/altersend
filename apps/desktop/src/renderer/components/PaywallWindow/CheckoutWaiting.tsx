import { Button } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { CheckoutWaitingStatus } from './CheckoutWaitingStatus'
import type { AccountPhaseProps } from './types'

export function CheckoutWaiting({ model, errorText }: AccountPhaseProps) {
  const { t } = useTranslation(['settings'])

  return (
    <div className='px-6 pb-6 pt-12'>
      <CheckoutWaitingStatus model={model} errorText={errorText} />
      <div className='flex justify-center gap-2 pt-8'>
        <Button size='sm' variant='secondary' disabled={model.busy} onClick={model.cancelUpgrade}>
          {t('settings:account.cancel')}
        </Button>
        <Button size='sm' disabled={model.busy} onClick={model.retryUpgrade}>
          {t('settings:account.checkAgain')}
        </Button>
      </div>
    </div>
  )
}
