import type { Translate } from '../i18n'
import { getKeepOnline, isLinkOnline, isUploading, type KeepOnlinePhase } from '../links/linkState'
import { readKeepOnline, useLinksStore } from '../links/linksStore'
import { transferStore, useTransferStore } from './store'
import type { TransferRole } from './types'

export interface LeaveCopy {
  title: string
  message: string
  confirm: string
}

export function getLeaveCopy(
  t: Translate,
  role: TransferRole | null,
  phase: KeepOnlinePhase
): LeaveCopy {
  if (role === 'sender' && isUploading(phase)) {
    return {
      title: t('common:confirm.leaveUploadTitle'),
      message: t('common:confirm.leaveUpload'),
      confirm: t('common:actions.endSession')
    }
  }
  return {
    title: t('common:actions.endSession'),
    message:
      role === 'sender'
        ? t('common:confirm.leaveShareSession')
        : t('common:confirm.leaveReceiveSession'),
    confirm: t('common:actions.continue')
  }
}

export function canLeaveFreely(role: TransferRole | null, phase: KeepOnlinePhase): boolean {
  return role === null || (role === 'sender' && isLinkOnline(phase))
}

export function canLeaveSessionNow(): boolean {
  const { role, topic } = transferStore.getState()
  return canLeaveFreely(role, readKeepOnline(topic).phase)
}

export function useKeepOnlinePhase(): KeepOnlinePhase {
  const topic = useTransferStore((s) => s.topic)
  return useLinksStore((s) => getKeepOnline(s, topic).phase)
}

export function useLeaveCopy(t: Translate): LeaveCopy {
  const role = useTransferStore((s) => s.role)
  return getLeaveCopy(t, role, useKeepOnlinePhase())
}
