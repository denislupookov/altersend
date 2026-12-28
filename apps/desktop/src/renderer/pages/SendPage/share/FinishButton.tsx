import { useState } from 'react'
import { clearSenderFlow, useLeaveCopy, type KeepOnlineViewModel } from '@altersend/domain'
import { Button } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { ConfirmDialog } from '../../../components'

export function FinishButton({ keep }: { keep: KeepOnlineViewModel }) {
  const { t } = useTranslation(['common'])
  const leave = useLeaveCopy(t)
  const [isLeaving, setIsLeaving] = useState(false)

  const finish = () => {
    setIsLeaving(false)
    clearSenderFlow()
  }

  return (
    <>
      <Button
        size='sm'
        variant='secondary'
        onClick={keep.isOnline ? finish : () => setIsLeaving(true)}
      >
        {keep.isOnline ? t('common:actions.done') : t('common:actions.endSession')}
      </Button>
      <ConfirmDialog
        open={isLeaving}
        title={leave.title}
        message={leave.message}
        confirmLabel={leave.confirm}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={finish}
        onCancel={() => setIsLeaving(false)}
      />
    </>
  )
}
