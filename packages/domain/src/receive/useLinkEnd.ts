import type { Translate } from '../i18n'
import type { ConnectFailureCode } from '../transfer/errors'
import { useTransferStore } from '../transfer/store'
import { TRANSFER_ERROR_CODES } from '../transfer/types'
import { getLinkEnd, getLinkEndCopy } from './linkEnd'
import type { ConnectStatus } from './pageUi'

export function useLinkEnd(t: Translate, code: ConnectFailureCode): ConnectStatus | null {
  const end = getLinkEnd(useTransferStore((s) => s.linkExpiresAt))
  if (code !== TRANSFER_ERROR_CODES.peerUnreachable || !end) return null

  return {
    tone: 'neutral',
    active: false,
    label:
      end === 'expired'
        ? t('receive:link.expiredLabel')
        : t('receive:connectFailure.peerUnreachable.label'),
    ...getLinkEndCopy(t, end)
  }
}
