import { Button } from '@altersend/components'
import {
  CONNECT_FAILURE_FIX_LABEL,
  clearSession,
  getConnectFailureFix,
  useLinkEnd,
  retryJoin,
  useSubscriptionStore,
  useTransferStore,
  type ConnectFailureCode
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { TransferActionGroup } from '../../components'
import { openPaywall } from '../../components/PaywallWindow'
import { openSettingsPanel } from '../../components/Settings'

interface ConnectFailureActionsProps {
  code: ConnectFailureCode
}

const FIX = {
  relaySettings: () => openSettingsPanel('connection'),
  upgrade: () => openPaywall()
}

export function ConnectFailureActions({ code }: ConnectFailureActionsProps) {
  const { t } = useTranslation(['receive', 'common', 'settings'])
  const isPro = useSubscriptionStore((s) => s.active)
  const retryTopic = useTransferStore((s) => s.retryTopic)
  const linkEnd = useLinkEnd(t, code)
  const fix = getConnectFailureFix(code, isPro)
  const canRetry = retryTopic !== null && !linkEnd

  return (
    <TransferActionGroup>
      <Button onClick={clearSession} size='sm' variant={fix ? 'ghost' : 'secondary'}>
        {t('receive:actions.useAnotherCode')}
      </Button>
      {fix ? (
        <Button onClick={FIX[fix]} size='sm' variant='secondary'>
          {t(CONNECT_FAILURE_FIX_LABEL[fix])}
        </Button>
      ) : null}
      {canRetry ? (
        <Button onClick={retryJoin} size='sm' variant='primary'>
          {t('common:actions.tryAgain')}
        </Button>
      ) : null}
    </TransferActionGroup>
  )
}
