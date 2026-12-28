import { useState } from 'react'
import { useNavigation } from 'expo-router'
import { usePreventRemove } from 'expo-router/react-navigation'
import { canLeaveSessionNow, useLeaveCopy } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import type { ConfirmDialogProps } from '@/src/components/ConfirmDialog'

export const USER_BACK_ACTIONS = new Set(['GO_BACK', 'POP'])

export function useLeaveSessionConfirm(onLeave: () => void) {
  const { t } = useTranslation(['common'])
  const navigation = useNavigation()
  const copy = useLeaveCopy(t)
  const [open, setOpen] = useState(false)

  usePreventRemove(true, ({ data }) => {
    if (!USER_BACK_ACTIONS.has(data.action.type)) {
      navigation.dispatch(data.action)
      return
    }

    if (canLeaveSessionNow()) {
      onLeave()
      return
    }

    setOpen(true)
  })

  const leaveDialog: ConfirmDialogProps = {
    open,
    title: copy.title,
    message: copy.message,
    confirmLabel: copy.confirm,
    cancelLabel: t('common:actions.cancel'),
    onConfirm: () => {
      setOpen(false)
      onLeave()
    },
    onCancel: () => setOpen(false)
  }

  return { leaveDialog }
}
