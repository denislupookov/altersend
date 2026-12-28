import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import crypto from 'hypercore-crypto'
import b4a from 'b4a'
import { TransferSwarm } from './swarm'

const { swarms } = vi.hoisted(() => ({
  swarms: [] as { refresh: ReturnType<typeof vi.fn<() => Promise<void>>> }[]
}))

vi.mock('hyperswarm', () => ({
  default: vi.fn(function () {
    const refresh = vi.fn(async () => {})
    const swarm = {
      refresh,
      dht: { connect: vi.fn() },
      connecting: 0,
      on: vi.fn(),
      join: vi.fn(),
      topics: () => [{ refresh }],
      destroy: async () => {}
    }
    swarms.push(swarm)
    return swarm
  })
}))

const newTopic = () => b4a.toString(crypto.randomBytes(32), 'hex')

function createSwarm() {
  return new TransferSwarm({
    onPeerConnected: () => {},
    onPeerDisconnected: () => {},
    onControlMessage: () => {}
  })
}

describe('TransferSwarm looks for the other device again', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    swarms.length = 0
  })

  it('keeps looking for half a minute after joining', async () => {
    await createSwarm().join(newTopic())
    await vi.advanceTimersByTimeAsync(6000)
    expect(swarms[0].refresh).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(swarms[0].refresh).toHaveBeenCalledTimes(10)
  })

  it('stops once a device is connected', async () => {
    const swarm = createSwarm()
    await swarm.join(newTopic())
    await vi.advanceTimersByTimeAsync(3000)
    vi.spyOn(swarm, 'peerCount', 'get').mockReturnValue(1)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(swarms[0].refresh).toHaveBeenCalledTimes(1)
  })

  it('stops when the session ends', async () => {
    const swarm = createSwarm()
    await swarm.join(newTopic())
    await swarm.endSession()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(swarms[0].refresh).not.toHaveBeenCalled()
  })
})
