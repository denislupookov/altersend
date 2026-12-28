import { useState } from 'react'
import { Button, MenuGroup, MenuItem, Spinner } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import {
  formatAccountCode,
  maskAccountCode,
  PLAN_NAME,
  subscriptionPeriod,
  useAccount,
  useCopiedFlag,
  usePlanSpace,
  useSpaceSummary,
  useSubscriptionStore
} from '@altersend/domain'
import { accountAdapter } from '../../../lifecycle/account'
import { openLinks } from '../../../lifecycle/linksControl'
import { ConfirmDialog } from '../../ConfirmDialog'
import { useToast } from '../../Toast'
import { CodeActions } from './CodeActions'
import { EndedPlan } from './EndedPlan'
import { PlanUsage } from './PlanUsage'
import { SectionShell } from './SectionShell'

const COPY_ID = 'account-code'

type Question = 'cancel' | 'logOut'

interface ActiveAccountSectionProps {
  onGetPlan: () => void
}

export function ActiveAccountSection({ onGetPlan }: ActiveAccountSectionProps) {
  const { t, i18n } = useTranslation(['settings', 'common', 'send'])
  const model = useAccount(accountAdapter)
  const { hasEnded, tier: savedTier } = useSubscriptionStore()
  const { max: maxSpace } = usePlanSpace()
  const language = i18n.resolvedLanguage ?? i18n.language
  const summary = useSpaceSummary(t, language)
  const { copiedId, flashCopied } = useCopiedFlag()
  const toast = useToast()
  const [asked, setAsked] = useState<Question | null>(null)
  const [isCodeShown, setIsCodeShown] = useState(false)
  const { account, subscription } = model

  if (!account) {
    return (
      <SectionShell title={t('settings:account.title')}>
        <div className='mt-2 flex items-center gap-3'>
          <Spinner size={18} />
        </div>
      </SectionShell>
    )
  }

  const code = formatAccountCode(account.code)
  const tier = model.currentTier ?? savedTier
  const plan = PLAN_NAME[tier]
  const canOfferMax = model.canUpgrade && summary.space?.isMostlyUsed
  const close = () => setAsked(null)

  const copyCode = async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      toast.show({ title: t('settings:account.copyFailed'), variant: 'error' })
      return false
    }
    flashCopied(COPY_ID)
    return true
  }

  const logOut = async () => {
    close()
    if (await copyCode()) subscription.logOut()
  }

  const cancel = () => {
    close()
    subscription.cancel()
  }

  const footer = (
    <div className='flex justify-end'>
      <Button size='sm' variant='danger' disabled={model.busy} onClick={() => setAsked('logOut')}>
        {t('settings:account.logOut')}
      </Button>
    </div>
  )

  return (
    <SectionShell title={t('settings:account.title')} footer={footer}>
      <div className='mt-1 flex flex-col gap-3'>
        {hasEnded ? (
          <EndedPlan plan={plan} lastDay={summary.lastDay} onRenew={onGetPlan} />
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
          {canOfferMax && (
            <MenuItem
              label={t('settings:account.getMoreSpace')}
              value={[PLAN_NAME.max, maxSpace].filter(Boolean).join(', ')}
              onPress={onGetPlan}
            />
          )}
          <MenuItem
            label={t('settings:account.linksOnline')}
            subtitle={
              summary.pausedCount > 0
                ? t('settings:account.uploadsPaused', { count: summary.pausedCount })
                : undefined
            }
            value={summary.onlineCount}
            onPress={() => openLinks()}
          />
          <MenuItem
            label={t('settings:account.yourCode')}
            value={isCodeShown ? code : maskAccountCode(account.code)}
            trailing={
              <CodeActions
                isShown={isCodeShown}
                isCopied={copiedId === COPY_ID}
                onToggle={() => setIsCodeShown(!isCodeShown)}
                onCopy={copyCode}
              />
            }
            isLast={!subscription.canCancel}
          />
          {subscription.canCancel && (
            <MenuItem
              isLast
              label={t('settings:account.cancelConfirm')}
              disabled={model.busy}
              onPress={() => setAsked('cancel')}
            />
          )}
        </MenuGroup>
      </div>

      {model.errorKey ? (
        <p className='m-0 mt-4 text-[12px] text-text-danger'>{t(model.errorKey)}</p>
      ) : null}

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
        onConfirm={cancel}
        onCancel={close}
      />
    </SectionShell>
  )
}
