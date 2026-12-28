import { describe, expect, it, vi } from 'vitest'
import type { AccountAction } from '../core'
import {
  abandon,
  assertHttpsUrl,
  buyFromStore,
  changeTier,
  leavePurchase,
  leaveUpgrade,
  restoreFromStore,
  type PurchaseContext
} from './purchaseFlow'

const MONTHLY = { tier: 'pro', plan: 'monthly' } as const
const BIGGER = { tier: 'max', plan: 'monthly' } as const

interface Options {
  stored?: string | null
  storedExists?: boolean
  restored?: boolean
  active?: boolean
  alreadyPaid?: boolean
}

function makeContext({
  stored = null,
  storedExists = true,
  restored = true,
  active = true,
  alreadyPaid = false
}: Options) {
  const actions: AccountAction[] = []
  const discarded: string[] = []
  const polled: string[] = []
  let written = stored

  const ctx = {
    client: {
      status: async () => ({
        exists: storedExists,
        active: alreadyPaid,
        validUntil: alreadyPaid ? '2030-01-01' : null
      }),
      create: async () => ({ code: 'new-code' }),
      syncStore: async () => ({ exists: true, active, validUntil: active ? '2030-01-01' : null })
    },
    storage: {
      read: async () => written,
      write: async (code: string) => {
        written = code
      },
      clear: async () => {
        written = null
      }
    },
    purchases: {
      identify: async () => {},
      restore: async () => restored,
      buy: async () => 'bought'
    },
    openUrl: async () => {},
    syncToken: async () => true,
    dispatch: (action: AccountAction) => actions.push(action),
    poll: (code: string) => {
      polled.push(code)
    },
    discard: async (code: string) => {
      discarded.push(code)
    }
  } as unknown as PurchaseContext

  return { ctx, actions, discarded, polled, code: () => written }
}

describe('restoreFromStore', () => {
  it('flags a restore that had to mint a new code', async () => {
    const { ctx, actions } = makeContext({ stored: null })

    expect(await restoreFromStore(ctx)).toBe('restored')
    expect(actions).toEqual([
      { type: 'purchased', account: { code: 'new-code', validUntil: '2030-01-01' }, rotated: true }
    ])
  })

  it('keeps a stored code and activates without flagging a rotation', async () => {
    const { ctx, actions } = makeContext({ stored: 'kept-code' })

    expect(await restoreFromStore(ctx)).toBe('restored')
    expect(actions).toEqual([
      { type: 'activated', account: { code: 'kept-code', validUntil: '2030-01-01' } }
    ])
  })

  it('discards a minted code when the store has nothing to restore', async () => {
    const { ctx, actions, discarded } = makeContext({ stored: null, restored: false })

    expect(await restoreFromStore(ctx)).toBe('nothingToRestore')
    expect(discarded).toEqual(['new-code'])
    expect(actions).toEqual([])
  })

  it('discards a minted code when the purchase did not move', async () => {
    const { ctx, discarded } = makeContext({ stored: null, active: false })

    expect(await restoreFromStore(ctx)).toBe('notMoved')
    expect(discarded).toEqual(['new-code'])
  })
})

describe('buyFromStore', () => {
  it('leaves the paywall before the store sheet opens', async () => {
    const { ctx, actions } = makeContext({ stored: 'kept-code' })

    await buyFromStore(ctx, { code: 'kept-code', fresh: false }, MONTHLY)

    expect(actions[0]?.type).toBe('upgrading')
  })

  it('waits for the entitlement instead of claiming success', async () => {
    const { ctx, actions, polled } = makeContext({ stored: 'kept-code', active: false })

    expect(await buyFromStore(ctx, { code: 'kept-code', fresh: false }, MONTHLY)).toBe(true)
    expect(actions.map((a) => a.type)).toEqual(['upgrading', 'awaitingApproval'])
    expect(polled).toEqual(['kept-code'])
  })

  it('reports success once the entitlement is confirmed', async () => {
    const { ctx, actions, polled } = makeContext({ stored: 'kept-code' })

    expect(await buyFromStore(ctx, { code: 'kept-code', fresh: false }, MONTHLY)).toBe(true)
    expect(actions.map((a) => a.type)).toEqual(['upgrading', 'purchased'])
    expect(polled).toEqual([])
  })
})

describe('changeTier', () => {
  const ACCOUNT = { code: 'code', validUntil: '2030-01-01', tier: 'pro' } as const

  const makeUpgrade = (
    tier: 'pro' | 'max',
    bought: 'bought' | 'pending' | 'cancelled' | null,
    url: string | null = 'https://billing.stripe.com/p/x'
  ) => {
    const { ctx, actions } = makeContext({ stored: 'code' })
    const upgrade = vi.fn(() => Promise.resolve(url))
    const openUrl = vi.fn(() => Promise.resolve())
    const poll = vi.fn()
    const syncToken = vi.fn(() => Promise.resolve(true))
    const buy = vi.fn(() => Promise.resolve(bought))
    const status = () => Promise.resolve({ exists: true, active: true, tier })
    const client = { ...ctx.client, upgrade, status }
    const purchases = bought ? { ...ctx.purchases, buy } : undefined
    const changes = { client, purchases, openUrl, poll, syncToken }
    const upgradeCtx = { ...ctx, ...changes } as unknown as PurchaseContext
    return { ctx: upgradeCtx, actions, upgrade, buy, openUrl, poll, syncToken }
  }

  it('opens the page to confirm a card upgrade and waits for the bigger plan', async () => {
    const { ctx, actions, upgrade, openUrl, poll } = makeUpgrade('pro', null)

    expect(await changeTier(ctx, ACCOUNT, BIGGER, 'pro')).toBe('awaitingPayment')
    expect(upgrade).toHaveBeenCalledWith('code', BIGGER)
    expect(openUrl).toHaveBeenCalledWith('https://billing.stripe.com/p/x')
    expect(poll).toHaveBeenCalledWith('code', 'max')
    expect(actions).toEqual([{ type: 'upgrading', account: ACCOUNT }])
  })

  it('only waits when the bigger plan is already paid for', async () => {
    const { ctx, openUrl, poll } = makeUpgrade('pro', null, null)

    expect(await changeTier(ctx, ACCOUNT, BIGGER, 'pro')).toBe('awaitingPayment')
    expect(openUrl).not.toHaveBeenCalled()
    expect(poll).toHaveBeenCalledWith('code', 'max')
  })

  it('stays on the plans when the page could not be opened', async () => {
    const { ctx, actions, poll } = makeUpgrade('pro', null, 'http://example.com')

    await expect(changeTier(ctx, ACCOUNT, BIGGER, 'pro')).rejects.toThrow()
    expect(actions).toEqual([])
    expect(poll).not.toHaveBeenCalled()
  })

  it('goes back to the running plan when the upgrade is left', async () => {
    const { ctx, actions, syncToken } = makeUpgrade('pro', null)

    await leaveUpgrade(ctx, ACCOUNT)
    expect(actions).toEqual([
      { type: 'activated', account: { code: 'code', validUntil: null, tier: 'pro' } }
    ])
    expect(syncToken).not.toHaveBeenCalled()
  })

  it('keeps an upgrade that was paid just before leaving', async () => {
    const { ctx, actions, syncToken } = makeUpgrade('max', null)

    await leaveUpgrade(ctx, ACCOUNT)
    expect(syncToken).toHaveBeenCalled()
    expect(actions).toEqual([
      { type: 'activated', account: { code: 'code', validUntil: null, tier: 'max' } }
    ])
  })

  it('keeps the account when leaving without a connection', async () => {
    const { ctx, actions } = makeUpgrade('pro', null)
    ctx.client.status = () => Promise.reject(new Error('offline'))

    await leaveUpgrade(ctx, ACCOUNT)
    expect(actions).toEqual([{ type: 'activated', account: ACCOUNT }])
  })

  it('tells the store which plan is being replaced', async () => {
    const { ctx, buy, upgrade } = makeUpgrade('max', 'bought')

    expect(await changeTier(ctx, ACCOUNT, BIGGER, 'pro')).toBe('upgraded')
    expect(buy).toHaveBeenCalledWith(BIGGER, 'pro')
    expect(upgrade).not.toHaveBeenCalled()
  })

  it('does not claim the bigger plan before the account has it', async () => {
    const { ctx, actions } = makeUpgrade('pro', 'bought')

    expect(await changeTier(ctx, ACCOUNT, BIGGER, 'pro')).toBe('awaitingApproval')
    expect(actions).toEqual([])
  })

  it('changes nothing when the store sheet is closed', async () => {
    const { ctx, actions } = makeUpgrade('pro', 'cancelled')

    expect(await changeTier(ctx, ACCOUNT, BIGGER, 'pro')).toBe('cancelled')
    expect(actions).toEqual([])
  })
})

describe('leavePurchase', () => {
  it('keeps the saved code when there is nothing left to cancel', async () => {
    const { ctx, actions, discarded, code } = makeContext({ stored: 'old-code' })

    await leavePurchase(ctx, null, null)
    expect(code()).toBe('old-code')
    expect(discarded).toEqual([])
    expect(actions).toEqual([{ type: 'showPaywall' }])
  })

  it('keeps the bigger plan when its token does not arrive', async () => {
    const { ctx, actions } = makeContext({ stored: 'old-code' })
    ctx.client.status = async () => ({ exists: true, active: true, tier: 'max' }) as never
    ctx.syncToken = () => Promise.reject(new Error('offline'))

    const account = { code: 'old-code', validUntil: null, tier: 'pro' } as const
    await leavePurchase(ctx, null, { account, tier: 'max' })
    expect(actions).toEqual([
      { type: 'activated', account: { code: 'old-code', validUntil: null, tier: 'max' } }
    ])
  })
})

describe('assertHttpsUrl', () => {
  it('passes https urls through', () => {
    expect(assertHttpsUrl('https://checkout.stripe.com/c/pay/x', 'checkout')).toBe(
      'https://checkout.stripe.com/c/pay/x'
    )
  })

  it('rejects any other scheme', () => {
    expect(() => assertHttpsUrl('file:///etc/passwd', 'checkout')).toThrow()
    expect(() => assertHttpsUrl('javascript:alert(1)', 'checkout')).toThrow()
    expect(() => assertHttpsUrl('http://example.com', 'checkout')).toThrow()
  })
})

describe('abandon', () => {
  it('keeps a code the payment already activated instead of deleting it', async () => {
    const { ctx, actions, discarded } = makeContext({ stored: null, alreadyPaid: true })

    await abandon(ctx, { code: 'paid-code', fresh: true })

    expect(discarded).toEqual([])
    expect(actions).toEqual([
      { type: 'purchased', account: { code: 'paid-code', validUntil: '2030-01-01' } }
    ])
  })

  it('discards a freshly minted code that was never paid for', async () => {
    const { ctx, discarded } = makeContext({ stored: null })

    await abandon(ctx, { code: 'new-code', fresh: true })

    expect(discarded).toEqual(['new-code'])
  })
})
