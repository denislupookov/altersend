import type { AccountAction, AccountState, PlanChoice, PlanTier } from '../core'
import type { AccountStorage, PurchaseAdapter } from '../ports'
import type { AccountClient, AccountStatus } from '../transport'
import { accountFrom } from './accountFrom'

export interface PurchaseContext {
  client: AccountClient
  storage: AccountStorage
  purchases?: PurchaseAdapter
  openUrl(url: string): Promise<void>
  syncToken(): Promise<unknown>
  dispatch(action: AccountAction): void
  poll(code: string, tier?: PlanTier): void
  discard(code: string): Promise<void>
}

export interface ReservedCode {
  code: string
  fresh: boolean
}

export interface TierChange {
  account: AccountState
  tier: PlanTier
}

const warn = (context: string, err: unknown) => console.warn(`[account] ${context}`, err)

export function assertHttpsUrl(url: string, context: string): string {
  if (!/^https:\/\//i.test(url)) throw new Error(`[account] ${context} returned a non-https url`)
  return url
}

export async function reserveCode(ctx: PurchaseContext): Promise<ReservedCode> {
  const stored = await ctx.storage.read()

  if (stored) {
    const existing = await ctx.client.status(stored)
    if (existing.exists) return { code: stored, fresh: false }
  }

  const created = await ctx.client.create()
  await ctx.storage.write(created.code)
  return { code: created.code, fresh: true }
}

export async function abandon(ctx: PurchaseContext, reserved: ReservedCode): Promise<void> {
  if (!reserved.fresh) {
    ctx.dispatch({ type: 'showPaywall' })
    return
  }

  const status = await ctx.client.status(reserved.code).catch((err) => {
    warn('status check before discard failed', err)
    return null
  })

  if (status?.active) {
    ctx.dispatch({ type: 'purchased', account: accountFrom(reserved.code, status) })
    await ctx.syncToken()
    return
  }

  await ctx.discard(reserved.code)
}

async function creditFromStore(ctx: PurchaseContext, code: string): Promise<AccountStatus | null> {
  try {
    return await ctx.client.syncStore(code)
  } catch (err) {
    warn('store sync failed, falling back to polling', err)
    return null
  }
}

async function settle(ctx: PurchaseContext, code: string): Promise<void> {
  const credited = await creditFromStore(ctx, code)
  const account = accountFrom(code, credited)

  if (!credited?.active) {
    ctx.dispatch({ type: 'awaitingApproval', account })
    ctx.poll(code)
    return
  }

  ctx.dispatch({ type: 'purchased', account })
  await ctx.syncToken()
}

export async function buyFromStore(
  ctx: PurchaseContext,
  reserved: ReservedCode,
  choice: PlanChoice
): Promise<boolean> {
  const { purchases } = ctx
  if (!purchases) return false

  const { code } = reserved

  ctx.dispatch({ type: 'upgrading', account: { code, validUntil: null } })
  await purchases.identify(code)
  const outcome = await purchases.buy(choice)

  if (outcome === 'cancelled') {
    await abandon(ctx, reserved)
    return false
  }

  if (outcome === 'pending') {
    ctx.dispatch({ type: 'awaitingApproval', account: { code, validUntil: null } })
    ctx.poll(code)
    return true
  }

  await settle(ctx, code)
  return true
}

export async function buyWithCard(
  ctx: PurchaseContext,
  reserved: ReservedCode,
  choice: PlanChoice
): Promise<boolean> {
  const { code } = reserved

  ctx.dispatch({ type: 'upgrading', account: { code, validUntil: null } })
  const url = assertHttpsUrl(await ctx.client.checkout(code, choice), 'checkout')
  await ctx.openUrl(url)
  ctx.poll(code)
  return true
}

export async function applyNewPlan(syncToken: () => Promise<unknown>): Promise<void> {
  await syncToken().catch((err: unknown) => warn('token sync after the upgrade failed', err))
}

export type UpgradeOutcome = 'upgraded' | 'awaitingApproval' | 'awaitingPayment' | 'cancelled'

async function confirmWithCard(
  ctx: PurchaseContext,
  account: AccountState,
  choice: PlanChoice
): Promise<UpgradeOutcome> {
  const url = await ctx.client.upgrade(account.code, choice)
  if (url) await ctx.openUrl(assertHttpsUrl(url, 'upgrade'))

  ctx.dispatch({ type: 'upgrading', account })
  ctx.poll(account.code, choice.tier)
  return 'awaitingPayment'
}

export async function changeTier(
  ctx: PurchaseContext,
  account: AccountState,
  choice: PlanChoice,
  current: PlanTier
): Promise<UpgradeOutcome> {
  const { client, purchases } = ctx
  const { code } = account
  if (!purchases) return confirmWithCard(ctx, account, choice)

  await purchases.identify(code)
  const outcome = await purchases.buy(choice, current)
  if (outcome === 'cancelled') return 'cancelled'
  if (outcome === 'pending') return 'awaitingApproval'
  await client.syncStore(code)

  const status = await client.status(code)
  await ctx.syncToken()
  if (status.tier !== choice.tier) return 'awaitingApproval'

  ctx.dispatch({ type: 'activated', account: accountFrom(code, status) })
  return 'upgraded'
}

export async function leaveUpgrade(ctx: PurchaseContext, account: AccountState): Promise<void> {
  const { code } = account
  const status = await ctx.client.status(code).catch((err) => {
    warn('status check after leaving the upgrade failed', err)
    return null
  })

  if (!status?.active) {
    ctx.dispatch({ type: 'activated', account })
    return
  }

  if (status.tier !== account.tier) await applyNewPlan(ctx.syncToken)
  ctx.dispatch({ type: 'activated', account: accountFrom(code, status) })
}

export async function leavePurchase(
  ctx: PurchaseContext,
  reserved: ReservedCode | null,
  change: TierChange | null
): Promise<void> {
  if (change) return leaveUpgrade(ctx, change.account)
  if (reserved) return abandon(ctx, reserved)
  ctx.dispatch({ type: 'showPaywall' })
}

export type RestoreOutcome = 'restored' | 'nothingToRestore' | 'notMoved'

export async function restoreFromStore(ctx: PurchaseContext): Promise<RestoreOutcome> {
  const { purchases } = ctx
  if (!purchases) return 'nothingToRestore'

  const reserved = await reserveCode(ctx)
  await purchases.identify(reserved.code)

  if (!(await purchases.restore())) {
    await abandon(ctx, reserved)
    return 'nothingToRestore'
  }

  const status = await ctx.client.syncStore(reserved.code)
  if (!status.active) {
    await abandon(ctx, reserved)
    return 'notMoved'
  }

  const account = accountFrom(reserved.code, status)

  ctx.dispatch(
    reserved.fresh ? { type: 'purchased', account, rotated: true } : { type: 'activated', account }
  )
  await ctx.syncToken()

  return 'restored'
}
