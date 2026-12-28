import { toPlanTier, type PlanTier } from '../core'
import type { AccountClient } from '../transport'
import { markTokenApplied, setSubscriptionActive, setSubscriptionTier } from './store'

const REFRESH_MS = 12 * 60 * 60 * 1000
const STALE_AFTER_MS = 5 * 60 * 1000

export interface AccountTokens {
  proToken: string | null
  accountToken: string | null
}

export interface TokenSyncOptions {
  client: AccountClient
  readCode(): Promise<string | null>
  applyTokens(tokens: AccountTokens): Promise<void>
  readCachedToken?(): Promise<string | null>
  cacheToken?(token: string | null): Promise<void>
}

export interface TokenSync {
  sync(): Promise<boolean>
  syncIfStale(minAgeMs?: number): Promise<boolean>
  start(): void
  stop(): void
}

interface TokenFacts {
  expiresAt: number | null
  tier: PlanTier
}

const UNREADABLE: TokenFacts = { expiresAt: null, tier: 'pro' }

function readTokenFacts(token: string): TokenFacts {
  try {
    const [body] = token.split('.')
    if (!body) return UNREADABLE

    const json = atob(body.replace(/-/g, '+').replace(/_/g, '/'))
    const { e: expiry, t: tier } = JSON.parse(json) as { e?: unknown; t?: unknown }

    return {
      expiresAt: typeof expiry === 'number' ? expiry * 1000 : null,
      tier: toPlanTier(tier)
    }
  } catch {
    return UNREADABLE
  }
}

export function createTokenSync({
  client,
  readCode,
  applyTokens,
  readCachedToken,
  cacheToken
}: TokenSyncOptions): TokenSync {
  let token: string | null = null
  let lastToken: string | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let lastSyncAt = 0
  let running: Promise<boolean> | null = null
  let queued: Promise<boolean> | null = null
  let generation = 0

  const report = (err: unknown) =>
    console.warn('[account] token sync failed:', err instanceof Error ? err.message : String(err))

  async function apply(): Promise<void> {
    if (lastToken) setSubscriptionTier(readTokenFacts(lastToken).tier)
    await applyTokens({ proToken: token, accountToken: lastToken })
    markTokenApplied()
  }

  async function push(): Promise<void> {
    setSubscriptionActive(token !== null, lastToken !== null)
    await apply()
    await cacheToken?.(lastToken)
  }

  async function seed(): Promise<void> {
    if (!readCachedToken) return

    const cached = await readCachedToken().catch(report)
    if (!cached || token) return

    lastToken = cached
    const { expiresAt } = readTokenFacts(cached)
    if (expiresAt !== null && expiresAt > Date.now()) {
      token = cached
      setSubscriptionActive(true)
    }
    await apply()
  }

  async function run(): Promise<boolean> {
    const attempt = ++generation
    const code = await readCode()

    if (!code) {
      if (attempt !== generation) return token !== null
      token = null
      lastToken = null
      await push()
      return false
    }

    let fresh: string | null
    try {
      const result = await client.token(code)
      fresh = result?.token ?? null
    } catch (err) {
      report(err)
      return token !== null
    }

    if (attempt !== generation) return token !== null

    token = fresh
    lastToken = fresh ?? lastToken
    lastSyncAt = Date.now()
    await push()

    return token !== null
  }

  function runNow(): Promise<boolean> {
    running = run().finally(() => {
      running = null
    })
    return running
  }

  function sync(): Promise<boolean> {
    if (!running) return runNow()
    queued ??= running
      .catch(() => false)
      .then(() => {
        queued = null
        return runNow()
      })
    return queued
  }

  async function syncIfStale(minAgeMs = STALE_AFTER_MS): Promise<boolean> {
    if (Date.now() - lastSyncAt < minAgeMs) return token !== null
    return sync()
  }

  return {
    sync,
    syncIfStale,
    start() {
      if (timer) return
      seed()
        .catch(report)
        .then(() => sync())
        .catch(report)
      timer = setInterval(() => {
        sync().catch(report)
      }, REFRESH_MS)
    },
    stop() {
      if (!timer) return
      clearInterval(timer)
      timer = null
    }
  }
}
