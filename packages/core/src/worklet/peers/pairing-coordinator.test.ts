import { afterEach, describe, expect, it, vi } from 'vitest'
import crypto from 'hypercore-crypto'
import b4a from 'b4a'
import type { DeviceIdentityStore } from '../identity/device-identity-store'
import type { PeerControlMessage } from '../transfer/control-channel'
import type { PeerIdentityStore } from '../transfer/peer-identity-store'
import type { PeerSession, TransferSwarmCallbacks } from '../transfer/swarm'
import { PairingCoordinator } from './pairing-coordinator'
import type { RememberedPeerStore } from './store'

interface FakeSwarm {
  callbacks: TransferSwarmCallbacks
  connect: (peerKey: string) => void
  sent: PeerControlMessage[]
}

const { swarms } = vi.hoisted(() => ({ swarms: [] as FakeSwarm[] }))

vi.mock('../transfer/swarm', () => ({
  TransferSwarm: vi.fn(function (callbacks: TransferSwarmCallbacks) {
    const connected = new Set<string>()
    let hosted: string | null = null
    const fake = {
      callbacks,
      sent: [] as PeerControlMessage[],
      connect: (peerKey: string) => {
        if (connected.has(peerKey)) return
        connected.add(peerKey)
        callbacks.onPeerConnected({ peerKey } as PeerSession)
      },
      generateKey: () => (hosted ??= b4a.toString(crypto.randomBytes(32), 'hex')),
      join: async () => {},
      getHandshakeHash: () => crypto.randomBytes(64),
      sendTo: (_peerKey: string, message: PeerControlMessage) => fake.sent.push(message),
      endSession: async () => {
        hosted = null
        connected.clear()
      },
      destroy: async () => {}
    }
    swarms.push(fake)
    return fake
  })
}))

const newKey = () => b4a.toString(crypto.randomBytes(32), 'hex')

function setup() {
  const keyPair = crypto.keyPair()
  const identity = { ...keyPair, displayName: 'Phone', deviceType: 'phone', createdAt: 0 }
  const pairing = new PairingCoordinator({
    identityStore: {} as PeerIdentityStore,
    deviceIdentityStore: { getOrCreate: async () => identity } as unknown as DeviceIdentityStore,
    rememberedStore: { get: async () => null } as unknown as RememberedPeerStore,
    emit: () => {},
    onRememberConfirmed: () => {}
  })
  return { pairing, swarm: swarms[swarms.length - 1] }
}

const votedFor = (swarm: FakeSwarm) =>
  swarm.sent.flatMap((message) => (message.type === 'remember-vote' ? [message.transferId] : []))

describe('PairingCoordinator', () => {
  afterEach(() => {
    swarms.length = 0
  })

  it('votes again when a second code is entered while the device is still connected', async () => {
    const { pairing, swarm } = setup()
    const [peerKey, first, second] = [newKey(), newKey(), newKey()]

    await pairing.join(first)
    swarm.connect(peerKey)
    await vi.waitFor(() => expect(votedFor(swarm)).toEqual([first]))

    await pairing.join(second)
    swarm.connect(peerKey)
    await vi.waitFor(() => expect(votedFor(swarm)).toEqual([first, second]))
    await pairing.destroy()
  })

  it('shows a new code every time and votes for that one', async () => {
    const { pairing, swarm } = setup()
    const peerKey = newKey()

    const { topic: first } = await pairing.host()
    swarm.connect(peerKey)
    const { topic: second } = await pairing.host()
    swarm.connect(peerKey)

    expect(second).not.toBe(first)
    await vi.waitFor(() => expect(votedFor(swarm)).toContain(second))
    await pairing.destroy()
  })
})
