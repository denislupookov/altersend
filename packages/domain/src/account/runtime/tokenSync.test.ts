import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountClient } from '../transport'
import { isSubscriptionActive, setSubscriptionActive, useSubscriptionStore } from './store'
import { createTokenSync } from './tokenSync'

const tokenFor = (expiresAt: number, tier = 'pro') =>
  `${btoa(JSON.stringify({ e: expiresAt / 1000, t: tier }))}.sig`
const LIVE = tokenFor(Date.now() + 3_600_000)
const LAPSED = tokenFor(Date.now() - 3_600_000)

function setup(answer: () => Promise<{ token: string } | null>, cached: string | null = null) {
  const applyTokens = vi.fn(() => Promise.resolve())
  const cacheToken = vi.fn(() => Promise.resolve())
  const readCode = vi.fn((): Promise<string | null> => Promise.resolve('code'))
  const sync = createTokenSync({
    client: { token: answer } as unknown as AccountClient,
    readCode,
    applyTokens,
    readCachedToken: () => Promise.resolve(cached),
    cacheToken
  })
  return { sync, applyTokens, cacheToken, readCode }
}

beforeEach(() => setSubscriptionActive(false))

describe('token sync', () => {
  it('uses a fresh token for everything', async () => {
    const { sync, applyTokens } = setup(() => Promise.resolve({ token: LIVE }))
    expect(await sync.sync()).toBe(true)
    expect(applyTokens).toHaveBeenLastCalledWith({ proToken: LIVE, accountToken: LIVE })
  })

  it('says when the engine has the token', async () => {
    useSubscriptionStore.setState({ tokenAppliedAt: null })
    const { sync, applyTokens } = setup(() => Promise.resolve({ token: LIVE }))
    applyTokens.mockImplementationOnce(() => {
      expect(useSubscriptionStore.getState().tokenAppliedAt).toBeNull()
      return Promise.resolve()
    })
    await sync.sync()
    expect(useSubscriptionStore.getState().tokenAppliedAt).not.toBeNull()
  })

  it('reads the plan from the token', async () => {
    const bigger = tokenFor(Date.now() + 3_600_000, 'max')
    const answer = vi
      .fn()
      .mockResolvedValueOnce({ token: bigger })
      .mockResolvedValue({ token: LIVE })
    const { sync } = setup(answer)
    await sync.sync()
    expect(useSubscriptionStore.getState().tier).toBe('max')
    await sync.sync()
    expect(useSubscriptionStore.getState().tier).toBe('pro')
  })

  it('keeps the last token for looking after links once the subscription ends', async () => {
    const answer = vi.fn().mockResolvedValueOnce({ token: LIVE }).mockResolvedValue(null)
    const { sync, applyTokens, cacheToken } = setup(answer)
    await sync.sync()
    expect(await sync.sync()).toBe(false)
    expect(useSubscriptionStore.getState()).toMatchObject({ active: false, hasEnded: true })
    expect(applyTokens).toHaveBeenLastCalledWith({ proToken: null, accountToken: LIVE })
    expect(cacheToken).toHaveBeenLastCalledWith(LIVE)
  })

  it('does not unlock Pro with a saved token that ran out', async () => {
    const offline = () => Promise.reject(new Error('offline'))
    const { sync, applyTokens } = setup(offline, LAPSED)
    sync.start()
    await vi.waitFor(() =>
      expect(applyTokens).toHaveBeenCalledWith({ proToken: null, accountToken: LAPSED })
    )
    sync.stop()
    expect(isSubscriptionActive()).toBe(false)
  })

  it('does not call a code that was never paid for an ended subscription', async () => {
    const { sync } = setup(() => Promise.resolve(null))
    await sync.sync()
    expect(useSubscriptionStore.getState()).toMatchObject({ active: false, hasEnded: false })
  })

  it('forgets both when the person logs out', async () => {
    const { sync, applyTokens, cacheToken, readCode } = setup(() =>
      Promise.resolve({ token: LIVE })
    )
    await sync.sync()
    readCode.mockResolvedValue(null)
    await sync.sync()
    expect(applyTokens).toHaveBeenLastCalledWith({ proToken: null, accountToken: null })
    expect(cacheToken).toHaveBeenLastCalledWith(null)
  })

  it('asks again when the plan changed while it was still asking', async () => {
    const bigger = tokenFor(Date.now() + 3_600_000, 'max')
    const answer = vi
      .fn()
      .mockResolvedValueOnce({ token: LIVE })
      .mockResolvedValue({ token: bigger })
    const { sync } = setup(answer)
    const running = sync.sync()
    await Promise.all([running, sync.sync(), sync.sync()])
    expect(answer).toHaveBeenCalledTimes(2)
    expect(useSubscriptionStore.getState().tier).toBe('max')
  })
})
