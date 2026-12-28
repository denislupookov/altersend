import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkNetwork, type NetworkNode } from './networkCheck'

function node(overrides: Partial<NetworkNode> & { responses?: number } = {}): NetworkNode {
  const { responses = 200, ...rest } = overrides
  return {
    online: true,
    randomized: false,
    stats: { requests: { responses } },
    fullyBootstrapped: () => Promise.resolve(),
    ...rest
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('network check on the running node', () => {
  it('answers at once when the node is up', async () => {
    expect(await checkNetwork(node())).toEqual({ status: 'direct' })
    expect(await checkNetwork(node({ randomized: true }))).toEqual({ status: 'limited' })
  })

  it('is offline when nobody ever answered', async () => {
    expect(await checkNetwork(node({ responses: 0 }))).toEqual({ status: 'offline' })
  })

  it('is offline when the node lost the network', async () => {
    expect(await checkNetwork(node({ online: false }))).toEqual({ status: 'offline' })
  })

  it('is online when starting is slow but others answer', async () => {
    const slow = checkNetwork(node({ fullyBootstrapped: () => new Promise(() => {}) }))
    await vi.advanceTimersByTimeAsync(12_000)
    expect(await slow).toEqual({ status: 'direct' })
  })

  it('goes by the answers when starting fails', async () => {
    const failing = { fullyBootstrapped: () => Promise.reject(new Error('closed')) }
    expect(await checkNetwork(node(failing))).toEqual({ status: 'direct' })
    expect(await checkNetwork(node({ ...failing, responses: 0 }))).toEqual({ status: 'offline' })
  })
})
