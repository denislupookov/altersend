import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAccountClient } from './client'

const BIGGER = { tier: 'max', plan: 'monthly' } as const
const client = createAccountClient('https://api.fake')

const answer = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(body, { status })))

afterEach(() => vi.unstubAllGlobals())

describe('upgrade', () => {
  it('returns the page to confirm it on', async () => {
    answer(200, { url: 'https://billing.stripe.com/p/x' })
    expect(await client.upgrade('code', BIGGER)).toBe('https://billing.stripe.com/p/x')
  })

  it('has no page when the bigger plan is already paid for', async () => {
    answer(409, { error: 'taken' })
    expect(await client.upgrade('code', BIGGER)).toBeNull()
  })

  it('reports any other refusal', async () => {
    answer(404, { error: 'none' })
    await expect(client.upgrade('code', BIGGER)).rejects.toMatchObject({ status: 404 })
  })
})
