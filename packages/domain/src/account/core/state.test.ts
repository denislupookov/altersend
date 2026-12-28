import { describe, expect, it } from 'vitest'
import { accountReducer, initialAccountSession, type AccountPhase } from './state'

const ACCOUNT = { code: 'code', validUntil: null, tier: 'pro' } as const
const inPhase = (phase: AccountPhase) => ({ ...initialAccountSession, phase, account: ACCOUNT })
const synced = (active: boolean, hasEnded: boolean, tier: 'pro' | 'max' = 'pro') =>
  ({ type: 'subscriptionSynced', active, hasEnded, tier }) as const

describe('accountReducer after a token sync', () => {
  it('ends the plan while the app is open', () => {
    const next = accountReducer(inPhase('active'), synced(false, true))
    expect(next).toMatchObject({ phase: 'ended', account: ACCOUNT })
  })

  it('takes a renewed plan back', () => {
    expect(accountReducer(inPhase('ended'), synced(true, false)).phase).toBe('active')
  })

  it('follows a plan that changed somewhere else', () => {
    const next = accountReducer(inPhase('active'), synced(true, false, 'max'))
    expect(next).toMatchObject({ phase: 'active', account: { code: 'code', tier: 'max' } })
  })

  it.each(['waiting', 'approval', 'success', 'entering', 'paywall'] as const)(
    'does not interrupt %s',
    (phase) => {
      const state = inPhase(phase)
      expect(accountReducer(state, synced(true, false, 'max'))).toBe(state)
      expect(accountReducer(state, synced(false, true))).toBe(state)
    }
  )

  it('stays active when the token could not be read yet', () => {
    const state = inPhase('active')
    expect(accountReducer(state, synced(false, false))).toBe(state)
  })
})
