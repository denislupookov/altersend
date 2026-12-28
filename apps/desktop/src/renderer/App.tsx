import { useCallback, useEffect, useState } from 'react'
import {
  acceptInvite,
  canLeaveSessionNow,
  clearSession,
  useLeaveCopy,
  useSimulatedLoading,
  useTransferStore,
  useWhatsNew,
  type IncomingInvite,
  type TransferRole
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { bridgeApi, hasBridge } from './api/bridgeApi'
import {
  ConfirmDialog,
  InviteBanner,
  OnboardingModal,
  PairRequestBanner,
  ToastProvider,
  UpdateBanner,
  WhatsNewModal,
  type TransferTab
} from './components'
import { isOnboardingCompleted, markOnboardingCompleted } from './lifecycle/onboardingStorage'
import { LinkOnlineNotice } from './lifecycle/LinkOnlineNotice'
import { subscribeOpenLinks } from './lifecycle/linksControl'
import { useExternalFiles } from './lifecycle/useExternalFiles'
import { useUpdateReady } from './lifecycle/useUpdateReady'
import { whatsNewStorage } from './lifecycle/whatsNewStorage'
import { BridgeUnavailablePage, LoadingPage, TransferPage } from './pages'

const SESSION_TAB: Record<TransferRole, TransferTab> = { sender: 'send', receiver: 'receive' }

interface PendingTabSwitch {
  tab: TransferTab
  onSwitched?: () => void
}

export default function App() {
  const { t } = useTranslation(['common'])
  const [showOnboarding, setShowOnboarding] = useState(() => !isOnboardingCompleted())
  const [activeTab, setActiveTab] = useState<TransferTab>('send')
  const [pendingSwitch, setPendingSwitch] = useState<PendingTabSwitch | null>(null)
  const [version] = useState(() => (hasBridge() ? bridgeApi.pkg().version : ''))
  const progress = useSimulatedLoading()
  const role = useTransferStore((s) => s.role)
  const leave = useLeaveCopy(t)
  const [linkToOpen, setLinkToOpen] = useState<string | null>(null)
  const forgetLinkToOpen = useCallback(() => setLinkToOpen(null), [])
  const updateReady = useUpdateReady()
  const whatsNew = useWhatsNew({
    version,
    storage: whatsNewStorage,
    isReturningUser: isOnboardingCompleted
  })
  const externalFiles = useExternalFiles(() => setActiveTab('send'))

  useEffect(
    () =>
      subscribeOpenLinks((topic) => {
        setLinkToOpen(topic)
        setActiveTab('links')
      }),
    []
  )

  const leaveSession = (tab: TransferTab, onLeft?: () => void): void => {
    setActiveTab(tab)
    clearSession()
      .catch((error) => console.error('App: clearSession failed', error))
      .then(() => onLeft?.())
  }

  const switchTab = (next: TransferTab, onSwitched?: () => void): void => {
    if (next === activeTab) {
      onSwitched?.()
      return
    }
    if (role === null || next === 'links' || SESSION_TAB[role] === next) {
      setActiveTab(next)
      onSwitched?.()
      return
    }
    if (canLeaveSessionNow()) {
      leaveSession(next, onSwitched)
      return
    }
    setPendingSwitch({ tab: next, onSwitched })
  }

  const joinInvite = (invite: IncomingInvite): void => {
    acceptInvite(invite).catch((error) => console.error('App: acceptInvite failed', error))
  }

  const confirmSwitchTab = () => {
    if (!pendingSwitch) return
    const { tab, onSwitched } = pendingSwitch
    setPendingSwitch(null)
    leaveSession(tab, onSwitched)
  }

  if (progress < 100) {
    return <LoadingPage progress={progress} />
  }

  if (!hasBridge()) {
    return <BridgeUnavailablePage />
  }

  return (
    <ToastProvider>
      <TransferPage
        version={version}
        activeTab={activeTab}
        linkToOpen={linkToOpen}
        onLinkOpened={forgetLinkToOpen}
        onTabChange={switchTab}
      />
      <LinkOnlineNotice isShareOpen={activeTab === 'send'} />
      <PairRequestBanner />
      <InviteBanner
        onAccept={(invite) => switchTab('receive', () => joinInvite(invite))}
        onAutoAccept={(invite) => {
          setActiveTab('receive')
          joinInvite(invite)
        }}
      />
      <UpdateBanner ready={updateReady} />
      <OnboardingModal
        open={showOnboarding}
        onFinish={() => {
          markOnboardingCompleted()
          setShowOnboarding(false)
        }}
      />
      <WhatsNewModal
        open={whatsNew.release !== null && !updateReady && !showOnboarding}
        release={whatsNew.release}
        version={version}
        onClose={whatsNew.dismiss}
      />
      <ConfirmDialog
        open={pendingSwitch !== null}
        title={leave.title}
        message={leave.message}
        confirmLabel={leave.confirm}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={confirmSwitchTab}
        onCancel={() => setPendingSwitch(null)}
      />
      <ConfirmDialog
        open={externalFiles.pending}
        title={leave.title}
        message={leave.message}
        confirmLabel={leave.confirm}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={externalFiles.confirm}
        onCancel={externalFiles.cancel}
      />
    </ToastProvider>
  )
}
