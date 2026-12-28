import { useEffect, useState } from 'react'
import { useTranslation } from '@altersend/locales'
import { PLAN_NAME, type AccountPhase } from '@altersend/domain'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  ApprovalWaiting,
  CheckoutWaiting,
  CodeEntry,
  finishUpgrade,
  isUpgradeEntry,
  PageIndicator,
  Paywall,
  ProIntro,
  PurchaseSuccess,
  useAccountModel,
  type AccountPhaseProps
} from '@/src/account'
import { isOnboardingEntry } from '@/src/account/onboardingEntry'
import { useToast } from '@/src/components/Toast'
import { successTap } from '@/src/haptics'
import { requestNotificationPermission } from '@/src/lifecycle/notificationPermission'

type PhaseScreen = (props: AccountPhaseProps) => React.ReactElement | null

const SCREENS: Record<AccountPhase, PhaseScreen> = {
  paywall: Paywall,
  entering: CodeEntry,
  approval: ApprovalWaiting,
  waiting: CheckoutWaiting,
  success: PurchaseSuccess,
  active: Paywall,
  ended: Paywall
}

const INTRO_PAGE_COUNT = 2

export default function AccountScreen() {
  const { t } = useTranslation(['settings'])
  const model = useAccountModel()
  const router = useRouter()
  const params = useLocalSearchParams()
  const [fromOnboarding] = useState(() => isOnboardingEntry(params))
  const [isUpgrading] = useState(() => isUpgradeEntry(params))
  const [showIntro, setShowIntro] = useState(fromOnboarding)
  const { show: showToast } = useToast()
  const isUpgraded = isUpgrading && model.currentTier === 'max'
  const isDone = model.phase === 'active' && (!isUpgrading || isUpgraded)

  useEffect(() => {
    if (!isDone) return
    if (isUpgraded) {
      successTap()
      showToast({ title: t('settings:account.successTitle', { plan: PLAN_NAME.max }) })
    }
    router.back()
    if (isUpgraded) finishUpgrade()
  }, [isDone, isUpgraded, router, showToast, t])

  useEffect(() => {
    if (!fromOnboarding) return
    return () => {
      requestNotificationPermission().catch((err: unknown) => {
        console.warn('account: notification permission request failed', err)
      })
    }
  }, [fromOnboarding])

  if (isDone) return null

  const dismiss = () => router.back()

  if (showIntro && model.phase === 'paywall') {
    return (
      <ProIntro
        onContinue={() => setShowIntro(false)}
        onDismiss={dismiss}
        pageIndicator={<PageIndicator count={INTRO_PAGE_COUNT} index={0} />}
      />
    )
  }

  const Screen = SCREENS[model.phase]

  return (
    <Screen model={model} errorText={model.errorKey && t(model.errorKey)} onDismiss={dismiss} />
  )
}
