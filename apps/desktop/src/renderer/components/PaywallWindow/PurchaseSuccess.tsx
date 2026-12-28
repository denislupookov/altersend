import { useState } from 'react'
import { Button } from '@altersend/components'
import type { AccountModel } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { PurchaseSuccessContent } from './PurchaseSuccessContent'
import { SavedCodeDialog } from './SavedCodeDialog'

export function PurchaseSuccess({ model }: { model: AccountModel }) {
  const { t } = useTranslation(['settings'])
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <div className='px-6 pb-6 pt-4'>
      <PurchaseSuccessContent model={model} />
      <div className='flex justify-end pt-6'>
        <Button size='sm' onClick={() => setIsConfirming(true)}>
          {t('settings:account.done')}
        </Button>
      </div>
      <SavedCodeDialog
        open={isConfirming}
        onConfirm={model.acknowledge}
        onCancel={() => setIsConfirming(false)}
      />
    </div>
  )
}
