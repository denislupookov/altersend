import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  accountErrorKey,
  accountReducer,
  formatAccountCodeInput,
  initialAccountSession,
  isAccountCodeReady,
  isValidAccountCode,
  normalizeAccountCode,
  type AccountPhase,
  type AccountState,
  type BillingPlan,
  type PlanPrices,
  type PlanTier,
  type SubscriptionBilling,
  type TierPrices
} from '../core'
import type { AccountStorage, PurchaseAdapter } from '../ports'
import { classifyAccountError, type AccountClient, type AccountStatus } from '../transport'
import { accountFrom } from './accountFrom'
import {
  abandon,
  applyNewPlan,
  assertHttpsUrl,
  buyFromStore,
  buyWithCard,
  changeTier,
  leavePurchase,
  reserveCode,
  restoreFromStore,
  type PurchaseContext,
  type ReservedCode,
  type TierChange
} from './purchaseFlow'
import { isSubscriptionActive, setSubscriptionBilling, useSubscriptionStore } from './store'
import { useEntitlementPoll } from './useEntitlementPoll'
import { usePlanPrices } from './usePlanPrices'
import { useStoreAvailability } from './useStoreAvailability'

export interface AccountAdapter {
  client: AccountClient
  storage: AccountStorage
  openUrl(url: string): Promise<void>
  syncToken(): Promise<unknown>
  purchases?: PurchaseAdapter
}

interface AccountStoreActions {
  restore(): Promise<boolean>
}

interface AccountSubscriptionActions extends Omit<SubscriptionBilling, 'provider'> {
  logOut(): void
  manage(): void
  cancel(): void
  managedByStore: boolean
  canManage: boolean
  canCancel: boolean
}

export interface AccountModel {
  phase: AccountPhase
  account: AccountState | null
  busy: boolean
  errorKey: string | null
  entry: string
  codeReady: boolean
  rotated: boolean
  storeUnavailable: boolean
  tier: PlanTier
  currentTier: PlanTier | null
  canUpgrade: boolean
  canUpgradeNow: boolean
  isYearlyOnly: boolean
  plan: BillingPlan
  offers: TierPrices
  prices: PlanPrices
  store?: AccountStoreActions
  subscription: AccountSubscriptionActions
  clearError(): void
  setEntry(input: string): void
  choosePlan(plan: BillingPlan): void
  chooseTier(tier: PlanTier): void
  prepareStore(): void
  showEntry(): void
  showPaywall(): void
  startUpgrade(): void
  retryUpgrade(): void
  cancelUpgrade(): void
  activate(): Promise<boolean>
  acknowledge(): void
}

const warn = (context: string, err: unknown) => console.warn(`[account] ${context}`, err)

export function useAccount(adapter: AccountAdapter): AccountModel {
  const { client, storage, openUrl, syncToken, purchases } = adapter
  const [session, dispatch] = useReducer(accountReducer, initialAccountSession)
  const [storeRequested, setStoreRequested] = useState(false)
  const storeUnavailable = useStoreAvailability(storeRequested ? purchases : undefined)
  const offers = usePlanPrices(client, purchases, storeRequested)
  const inFlight = useRef(false)
  const pending = useRef<ReservedCode | null>(null)
  const tierChange = useRef<TierChange | null>(null)

  const creditPurchase = useCallback(
    async (code: string, status: AccountStatus) => {
      const account = accountFrom(code, status)
      const change = tierChange.current
      pending.current = null

      if (change) {
        await applyNewPlan(syncToken)
        if (tierChange.current !== change) return
        tierChange.current = null
        dispatch({ type: 'activated', account })
        return
      }

      dispatch({ type: 'purchased', account })
      await syncToken()
    },
    [syncToken]
  )

  const reportTimeout = useCallback(() => dispatch({ type: 'failed', error: 'timedOut' }), [])

  const { start: pollUntilActive, stop: stopPolling } = useEntitlementPoll({
    client,
    onActive: creditPurchase,
    onTimeout: reportTimeout
  })

  const run = useCallback(async (action: () => Promise<boolean>): Promise<boolean> => {
    if (inFlight.current) return false

    inFlight.current = true
    dispatch({ type: 'started' })

    try {
      const ok = await action()
      dispatch({ type: 'settled' })
      return ok
    } catch (err) {
      warn('action failed', err)
      dispatch({ type: 'failed', error: classifyAccountError(err) })
      return false
    } finally {
      inFlight.current = false
    }
  }, [])

  const forget = useCallback(async () => {
    pending.current = null
    tierChange.current = null
    stopPolling()
    await storage.clear()
    setSubscriptionBilling()
    dispatch({ type: 'forgotten' })

    await syncToken()
  }, [stopPolling, storage, syncToken])

  const discard = useCallback(
    async (code: string) => {
      await client.remove(code).catch((err) => warn('orphan cleanup failed', err))
      await forget()
    },
    [client, forget]
  )

  useEffect(() => {
    let cancelled = false

    storage
      .read()
      .then(async (code) => {
        if (!code || cancelled) return

        if (isSubscriptionActive()) {
          dispatch({ type: 'activated', account: { code, validUntil: null } })
        }

        const status = await client.status(code)
        if (cancelled) return

        if (!status.exists) {
          await forget()
          return
        }

        if (status.active) {
          dispatch({
            type: 'activated',
            account: accountFrom(code, status)
          })
          return
        }

        if (isSubscriptionActive() || useSubscriptionStore.getState().hasEnded) {
          dispatch({ type: 'ended', account: { code, validUntil: null } })
          return
        }

        dispatch({ type: 'showPaywall' })
      })
      .catch((err) => warn('status lookup failed', err))

    return () => {
      cancelled = true
    }
  }, [client, forget, storage])

  const subscriptionActive = useSubscriptionStore((state) => state.active)
  const subscriptionEnded = useSubscriptionStore((state) => state.hasEnded)
  const tokenAppliedAt = useSubscriptionStore((state) => state.tokenAppliedAt)

  useEffect(() => {
    if (tokenAppliedAt === null) return
    const { active, hasEnded, tier: syncedTier } = useSubscriptionStore.getState()
    dispatch({ type: 'subscriptionSynced', active, hasEnded, tier: syncedTier })
  }, [tokenAppliedAt])

  useEffect(() => {
    if (session.phase !== 'paywall' || session.account) return
    if (!subscriptionActive && !subscriptionEnded) return

    let cancelled = false
    storage
      .read()
      .then((code) => {
        if (!code || cancelled) return
        const type = subscriptionActive ? 'activated' : 'ended'
        dispatch({ type, account: { code, validUntil: null } })
      })
      .catch((err) => warn('cached entitlement lookup failed', err))

    return () => {
      cancelled = true
    }
  }, [session.account, session.phase, storage, subscriptionActive, subscriptionEnded])

  const [isBillingLoaded, setIsBillingLoaded] = useState(false)
  const billing = useSubscriptionStore((state) => state.billing)
  const savedTier = useSubscriptionStore((state) => state.tier)
  const accountProvider = isBillingLoaded ? null : session.account?.provider
  const provider = accountProvider ?? billing.provider
  const managedByStore = provider === 'revenuecat'
  const isMember = session.phase === 'active' || (session.phase === 'paywall' && subscriptionActive)
  const currentTier = isMember ? (session.account?.tier ?? savedTier) : null
  const paysHere = purchases ? managedByStore : provider === 'stripe'
  const hasBiggest = currentTier === 'max' || savedTier === 'max'
  const canUpgrade = isMember && !hasBiggest && Boolean(offers.max) && paysHere
  const canUpgradeNow = canUpgrade && !billing.cancelling
  const isYearlyOnly = canUpgrade && billing.interval === 'year'
  const plan = isYearlyOnly ? 'yearly' : session.plan
  const chosenTier = offers.max ? session.tier : 'pro'
  const tier = canUpgrade ? 'max' : chosenTier

  const context = useMemo<PurchaseContext>(
    () => ({
      client,
      storage,
      purchases,
      openUrl,
      syncToken,
      dispatch,
      poll: pollUntilActive,
      discard
    }),
    [client, discard, openUrl, pollUntilActive, purchases, storage, syncToken]
  )

  const activeCode = session.phase === 'active' ? session.account?.code : undefined
  const latestCode = useRef(activeCode)
  latestCode.current = activeCode

  const readBilling = useCallback(async () => {
    setIsBillingLoaded(false)

    if (!activeCode) return

    const state = await client.subscription(activeCode).catch((err) => {
      warn('subscription lookup failed', err)
      return null
    })

    if (activeCode !== latestCode.current) return

    if (state) setSubscriptionBilling(state)
    setIsBillingLoaded(state !== null)
  }, [activeCode, client])

  useEffect(() => {
    readBilling()
  }, [readBilling])

  const startUpgrade = useCallback(() => {
    if (storeUnavailable || (currentTier && !canUpgradeNow)) return

    const choice = { tier, plan }
    if (canUpgrade) {
      const account = session.account
      if (!account) return
      run(async () => {
        const outcome = await changeTier(context, account, choice, 'pro').catch(async (err) => {
          await readBilling()
          throw err
        })
        if (outcome === 'awaitingPayment') tierChange.current = { account, tier }
        if (outcome === 'awaitingApproval') dispatch({ type: 'failed', error: 'awaitingApproval' })
        return outcome === 'upgraded'
      })
      return
    }

    run(async () => {
      const reserved = await reserveCode(context)
      pending.current = reserved

      try {
        return context.purchases
          ? await buyFromStore(context, reserved, choice)
          : await buyWithCard(context, reserved, choice)
      } catch (err) {
        await abandon(context, reserved)
        throw err
      }
    })
  }, [
    canUpgrade,
    canUpgradeNow,
    context,
    currentTier,
    plan,
    readBilling,
    run,
    session.account,
    storeUnavailable,
    tier
  ])

  const restore = useCallback(() => {
    return run(async () => {
      const outcome = await restoreFromStore(context)

      if (outcome === 'nothingToRestore') {
        dispatch({ type: 'failed', error: 'nothingToRestore' })
        return false
      }

      if (outcome === 'notMoved') {
        dispatch({ type: 'failed', error: 'restoreNotMoved' })
        return false
      }

      return true
    })
  }, [context, run])

  const store = useMemo<AccountStoreActions | undefined>(
    () => (purchases ? { restore } : undefined),
    [purchases, restore]
  )

  const retryUpgrade = useCallback(() => {
    if (!session.account) return

    dispatch({ type: 'upgrading', account: session.account })
    pollUntilActive(session.account.code, tierChange.current?.tier)
  }, [pollUntilActive, session.account])

  const cancelUpgrade = useCallback(() => {
    const reserved = pending.current
    const change = tierChange.current
    run(async () => {
      stopPolling()
      pending.current = null
      tierChange.current = null

      await leavePurchase(context, reserved, change)

      return true
    })
  }, [context, run, stopPolling])

  const activate = useCallback(
    () =>
      run(async () => {
        const code = normalizeAccountCode(session.entry)
        if (!isValidAccountCode(code)) {
          dispatch({ type: 'failed', error: 'unknownCode' })
          return false
        }

        const status = await client.status(code)
        if (!status.exists) {
          dispatch({ type: 'failed', error: 'unknownCode' })
          return false
        }

        if (!status.active) {
          dispatch({ type: 'failed', error: 'expiredCode' })
          return false
        }

        await storage.write(code)
        dispatch({
          type: 'activated',
          account: accountFrom(code, status)
        })
        await syncToken()

        return true
      }),
    [client, run, session.entry, storage, syncToken]
  )

  const manage = useCallback(() => {
    run(async () => {
      if (!session.account) return false

      const url = managedByStore && purchases ? await purchases.managementUrl() : null
      if (!url) return false

      await openUrl(assertHttpsUrl(url, 'manage'))
      return true
    })
  }, [managedByStore, openUrl, purchases, run, session.account])

  const cancel = useCallback(() => {
    run(async () => {
      if (!session.account) return false

      await client.cancel(session.account.code)
      await readBilling()

      return true
    })
  }, [client, readBilling, run, session.account])

  const logOut = useCallback(() => {
    run(async () => {
      await forget()

      return true
    })
  }, [forget, run])

  const subscription = useMemo<AccountSubscriptionActions>(
    () => ({
      logOut,
      manage,
      cancel,
      managedByStore,
      cancelling: billing.cancelling,
      endsAt: billing.endsAt,
      interval: billing.interval,
      canManage: managedByStore && Boolean(purchases),
      canCancel: provider === 'stripe' && isBillingLoaded && !billing.cancelling
    }),
    [
      billing.cancelling,
      billing.endsAt,
      billing.interval,
      cancel,
      isBillingLoaded,
      logOut,
      manage,
      managedByStore,
      provider,
      purchases
    ]
  )

  const setEntry = useCallback(
    (input: string) => dispatch({ type: 'entryChanged', entry: formatAccountCodeInput(input) }),
    []
  )

  const choosePlan = useCallback((plan: BillingPlan) => dispatch({ type: 'planChosen', plan }), [])
  const chooseTier = useCallback(
    (chosen: PlanTier) => dispatch({ type: 'tierChosen', tier: chosen }),
    []
  )
  const clearError = useCallback(() => dispatch({ type: 'errorCleared' }), [])
  const showEntry = useCallback(() => dispatch({ type: 'showEntry' }), [])
  const showPaywall = useCallback(() => dispatch({ type: 'showPaywall' }), [])
  const acknowledge = useCallback(() => dispatch({ type: 'acknowledged' }), [])
  const prepareStore = useCallback(() => setStoreRequested(true), [])

  return useMemo(
    () => ({
      phase: session.phase,
      account: session.account,
      busy: session.busy,
      errorKey: accountErrorKey(session.error),
      entry: session.entry,
      codeReady: isAccountCodeReady(session.entry),
      rotated: session.rotated,
      storeUnavailable,
      tier,
      currentTier,
      canUpgrade,
      canUpgradeNow,
      isYearlyOnly,
      plan,
      offers,
      prices: offers[tier] ?? {},
      store,
      subscription,
      clearError,
      setEntry,
      choosePlan,
      chooseTier,
      prepareStore,
      showEntry,
      showPaywall,
      startUpgrade,
      retryUpgrade,
      cancelUpgrade,
      activate,
      acknowledge
    }),
    [
      acknowledge,
      activate,
      canUpgrade,
      canUpgradeNow,
      cancelUpgrade,
      choosePlan,
      chooseTier,
      clearError,
      currentTier,
      isYearlyOnly,
      offers,
      plan,
      prepareStore,
      retryUpgrade,
      session,
      setEntry,
      showEntry,
      showPaywall,
      startUpgrade,
      store,
      storeUnavailable,
      subscription,
      tier
    ]
  )
}
