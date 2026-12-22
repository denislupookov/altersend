import { describe, it, expect } from 'vitest'
import b4a from 'b4a'
import c from 'compact-encoding'
import crypto from 'hypercore-crypto'
import type { DeviceIdentity } from '../identity/device-identity-store'
import type { RememberedPeer } from '../peers/remembered-peer'
import type { DeviceInvite } from '../transfer/control-channel'
import type { TransferIPCMessage } from '../rpc/events'
import { BadRequestError } from '../rpc/protocol'
import { PUSH_PAYLOAD_VERSION, pushPayloadEncoding } from './encoding'
import { PUSH_INVITE_TTL_MS, PushInbox } from './inbox'
import { derivePushKey, derivePushTopic } from './keys'
import { sealInvite } from './seal'

const hex = (bytes: Uint8Array): string => b4a.toString(bytes, 'hex')
const NOW = 1_800_000_000_000

function makeIdentity(): DeviceIdentity {
  const kp = crypto.keyPair()
  return {
    publicKey: kp.publicKey,
    secretKey: kp.secretKey,
    displayName: 'iPhone',
    deviceType: 'phone',
    createdAt: 0
  }
}

function makePeer(overrides: Partial<RememberedPeer> = {}): RememberedPeer {
  return {
    remoteDevicePubkey: hex(crypto.randomBytes(32)),
    rendezvousTopic: hex(crypto.randomBytes(32)),
    displayName: 'Work laptop',
    deviceType: 'laptop',
    isMine: true,
    autoAccept: false,
    blocked: false,
    pairedAt: 0,
    lastSeenAt: 0,
    ...overrides
  }
}

function makeInvite(): DeviceInvite {
  return {
    type: 'invite',
    displayName: 'MacBook',
    deviceType: 'laptop',
    topic: hex(crypto.randomBytes(32)),
    fileCount: 2,
    totalSize: 2048
  }
}

function pushFor(
  peer: RememberedPeer,
  recipient: DeviceIdentity,
  invite: DeviceInvite,
  sentAt = NOW
): string {
  const encoded = c.encode(pushPayloadEncoding, {
    version: PUSH_PAYLOAD_VERSION,
    discoveryKey: derivePushTopic(peer.rendezvousTopic, hex(recipient.publicKey)),
    payload: sealInvite(
      derivePushKey(peer.rendezvousTopic, hex(recipient.publicKey)),
      invite,
      sentAt
    )
  })
  return b4a.toString(encoded, 'base64')
}

function setup(peers: RememberedPeer[] | null) {
  const identity = makeIdentity()
  const emits: TransferIPCMessage[] = []
  const inbox = new PushInbox({
    deviceIdentityStore: { getOrCreate: async () => identity },
    rememberedStore: { tryList: async () => peers },
    emit: (event) => emits.push(event),
    now: () => NOW
  })
  return { identity, emits, inbox }
}

describe('PushInbox', () => {
  it('lists a route per paired device with its key and name, skipping blocked ones', async () => {
    const peer = makePeer()
    const blocked = makePeer({ blocked: true })
    const { identity, inbox } = setup([peer, blocked])
    const recipient = hex(identity.publicKey)

    expect(await inbox.directory()).toEqual([
      {
        topic: hex(derivePushTopic(peer.rendezvousTopic, recipient)),
        key: hex(derivePushKey(peer.rendezvousTopic, recipient)),
        deviceName: 'Work laptop'
      }
    ])
  })

  it('turns a push into an invite from the paired device', async () => {
    const peer = makePeer()
    const { identity, emits, inbox } = setup([peer])
    const invite = makeInvite()

    expect(await inbox.open(pushFor(peer, identity, invite))).toBe(true)
    expect(emits).toEqual([
      {
        type: 'invite-received',
        remoteDevicePubkey: peer.remoteDevicePubkey,
        displayName: 'Work laptop',
        deviceType: 'laptop',
        topic: invite.topic,
        fileCount: 2,
        totalSize: 2048
      }
    ])
  })

  it('ignores pushes meant for the other side of the pair', async () => {
    const peer = makePeer()
    const { emits, inbox } = setup([peer])

    expect(await inbox.open(pushFor(peer, makeIdentity(), makeInvite()))).toBe(false)
    expect(emits).toEqual([])
  })

  it('ignores pushes from blocked devices', async () => {
    const peer = makePeer({ blocked: true })
    const { identity, emits, inbox } = setup([peer])

    expect(await inbox.open(pushFor(peer, identity, makeInvite()))).toBe(false)
    expect(emits).toEqual([])
  })

  it('ignores pushes older than the time limit', async () => {
    const peer = makePeer()
    const { identity, emits, inbox } = setup([peer])
    const stale = pushFor(peer, identity, makeInvite(), NOW - PUSH_INVITE_TTL_MS - 1)

    expect(await inbox.open(stale)).toBe(false)
    expect(emits).toEqual([])
  })

  it('opens the same push only once', async () => {
    const peer = makePeer()
    const { identity, emits, inbox } = setup([peer])
    const payload = pushFor(peer, identity, makeInvite())

    expect(await inbox.open(payload)).toBe(true)
    expect(await inbox.open(payload)).toBe(false)
    expect(emits).toHaveLength(1)
  })

  it('ignores a push for an invite that already arrived over P2P', async () => {
    const peer = makePeer()
    const { identity, emits, inbox } = setup([peer])
    const invite = makeInvite()
    inbox.markHandled(invite.topic)

    expect(await inbox.open(pushFor(peer, identity, invite))).toBe(false)
    expect(emits).toEqual([])
  })

  it('ignores malformed payloads', async () => {
    const { emits, inbox } = setup([makePeer()])

    expect(await inbox.open('not-a-push')).toBe(false)
    expect(emits).toEqual([])
  })

  it('refuses to list topics when paired devices cannot be read', async () => {
    const { inbox } = setup(null)

    await expect(inbox.directory()).rejects.toThrow('unavailable')
  })

  it('ignores pushes when paired devices cannot be read', async () => {
    const peer = makePeer()
    const { identity, emits } = setup([peer])
    const { inbox } = setup(null)

    expect(await inbox.open(pushFor(peer, identity, makeInvite()))).toBe(false)
    expect(emits).toEqual([])
  })

  it('rejects an empty payload', async () => {
    const { inbox } = setup([])

    await expect(inbox.open('')).rejects.toBeInstanceOf(BadRequestError)
  })
})
