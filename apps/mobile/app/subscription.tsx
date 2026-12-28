import { useEffect, useRef, useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { MenuGroup, MenuItem, Spinner, useTheme } from '@altersend/components'
import {
  ArrowUpCircleIcon,
  ArrowUpRightIcon,
  CloudIcon,
  LockIcon,
  LogOutIcon,
  RotateCwIcon,
  type IconProps
} from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import {
  formatAccountCode,
  maskAccountCode,
  PLAN_NAME,
  subscriptionPeriod,
  usePlanSpace,
  useSpaceSummary,
  useSubscriptionStore
} from '@altersend/domain'
import { openUpgrade, useAccountModel } from '@/src/account'
import { CodeActions } from '@/src/account/subscription/CodeActions'
import { EndedPlan } from '@/src/account/subscription/EndedPlan'
import { PlanUsage } from '@/src/account/subscription/PlanUsage'
import { useCopyAccountCode } from '@/src/account/useCopyAccountCode'
import { ConfirmDialog, Layout } from '@/src/components'
import { useToast } from '@/src/components/Toast'
import { selectionTap } from '@/src/haptics'
import { openLinks } from '@/src/lifecycle/openLinks'

type Question = 'cancel' | 'logOut'

const ICON_SIZE = 19
const STORE_NAME = Platform.OS === 'ios' ? 'App Store' : 'Google Play'

export default function SubscriptionScreen() {
  const { t, i18n } = useTranslation(['settings', 'common', 'send'])
  const language = i18n.resolvedLanguage ?? i18n.language
  const { theme } = useTheme()
  const c = theme.colors
  const toast = useToast()
  const router = useRouter()
  const model = useAccountModel()
  const summary = useSpaceSummary(t, language)
  const { active, hasEnded, tier: savedTier } = useSubscriptionStore()
  const { max: maxSpace } = usePlanSpace()
  const { copied, copyCode } = useCopyAccountCode(model.account?.code, () =>
    toast.show({ title: t('send:connection.copiedToast') })
  )
  const [asked, setAsked] = useState<Question | null>(null)
  const [isCodeShown, setIsCodeShown] = useState(false)
  const wasMember = useRef(false)

  const { errorKey, clearError, account, prepareStore, subscription } = model
  const isMember = active || hasEnded
  const tier = model.currentTier ?? savedTier
  const plan = PLAN_NAME[tier]
  const canOfferMax = model.canUpgrade && summary.space?.isMostlyUsed

  useEffect(() => {
    if (active) prepareStore()
  }, [active, prepareStore])

  useEffect(() => {
    if (!errorKey) return
    toast.show({ title: t(errorKey), tone: 'error' })
    clearError()
  }, [errorKey, clearError, toast, t])

  useEffect(() => {
    if (wasMember.current && !isMember) router.back()
    wasMember.current = isMember
  }, [isMember, router])

  if (!account) {
    return (
      <Layout hasNativeHeader>
        <View style={styles.loading}>
          <Spinner size={18} color={c.colorTextMuted} />
        </View>
      </Layout>
    )
  }

  const { canManage, canCancel, cancelling } = subscription
  const code = formatAccountCode(account.code)
  const close = () => setAsked(null)
  const icon = (Icon: React.ComponentType<IconProps>, color: string = c.colorTextSecondary) => (
    <Icon size={ICON_SIZE} color={color} />
  )

  const toggleCode = () => {
    selectionTap()
    setIsCodeShown(!isCodeShown)
  }

  const logOut = async () => {
    close()
    if (await copyCode()) {
      subscription.logOut()
      return
    }
    toast.show({ title: t('settings:account.copyFailed'), tone: 'error' })
  }

  const renderChange = () => {
    if (hasEnded) return null
    if (canManage) {
      return (
        <MenuItem
          isLast
          label={cancelling ? t('settings:account.renew') : t('settings:account.changeOrCancel')}
          value={STORE_NAME}
          icon={icon(RotateCwIcon)}
          trailing={<ArrowUpRightIcon size={16} color={c.colorTextMuted} />}
          disabled={model.busy}
          onPress={subscription.manage}
        />
      )
    }
    if (!canCancel) return null
    return (
      <MenuItem
        isLast
        label={t('settings:account.cancelConfirm')}
        icon={icon(RotateCwIcon)}
        disabled={model.busy}
        onPress={() => setAsked('cancel')}
      />
    )
  }

  const change = renderChange()

  return (
    <Layout hasNativeHeader>
      <View style={styles.groups}>
        {hasEnded ? (
          <EndedPlan
            plan={plan}
            lastDay={summary.lastDay}
            onRenew={() => router.push('/account')}
          />
        ) : (
          <PlanUsage
            tier={tier}
            summary={summary}
            period={subscriptionPeriod(
              { ...subscription, validUntil: account.validUntil },
              t,
              language
            )}
          />
        )}

        <MenuGroup>
          {canOfferMax ? (
            <MenuItem
              label={t('settings:account.getMoreSpace')}
              value={[PLAN_NAME.max, maxSpace].filter(Boolean).join(', ')}
              icon={icon(ArrowUpCircleIcon)}
              onPress={() => openUpgrade()}
            />
          ) : null}
          <MenuItem
            label={t('settings:account.linksOnline')}
            subtitle={
              summary.pausedCount > 0
                ? t('settings:account.uploadsPaused', { count: summary.pausedCount })
                : undefined
            }
            value={summary.onlineCount}
            icon={icon(CloudIcon)}
            onPress={() => openLinks()}
          />
          <MenuItem
            label={t('settings:account.yourCode')}
            subtitle={isCodeShown ? code : maskAccountCode(account.code)}
            icon={icon(LockIcon)}
            trailing={
              <CodeActions
                isShown={isCodeShown}
                isCopied={copied}
                onToggle={toggleCode}
                onCopy={copyCode}
              />
            }
            isLast={change === null}
          />
          {change}
        </MenuGroup>

        <MenuGroup>
          <MenuItem
            isLast
            tone='danger'
            label={t('settings:account.logOut')}
            icon={icon(LogOutIcon, c.colorDanger)}
            chevron={false}
            disabled={model.busy}
            onPress={() => setAsked('logOut')}
          />
        </MenuGroup>
      </View>

      <ConfirmDialog
        destructive
        open={asked === 'logOut'}
        title={t('settings:account.logOutTitle')}
        message={t('settings:account.logOutBody', { code, plan })}
        confirmLabel={t('settings:account.copyAndLogOut')}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={logOut}
        onCancel={close}
      />

      <ConfirmDialog
        destructive
        open={asked === 'cancel'}
        title={t('settings:account.cancelTitle')}
        message={t('settings:account.cancelBody', { plan })}
        confirmLabel={t('settings:account.cancelConfirm')}
        cancelLabel={t('settings:account.keepPro', { plan })}
        onConfirm={() => {
          close()
          subscription.cancel()
        }}
        onCancel={close}
      />
    </Layout>
  )
}

const styles = StyleSheet.create({
  groups: { gap: 16 },
  loading: { alignItems: 'center', paddingTop: 32 }
})
