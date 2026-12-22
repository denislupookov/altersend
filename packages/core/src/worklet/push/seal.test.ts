import { describe, it, expect } from 'vitest'
import b4a from 'b4a'
import crypto from 'hypercore-crypto'
import type { DeviceInvite } from '../transfer/control-channel'
import { derivePushKey, derivePushTopic } from './keys'
import { sealInvite, unsealInvite } from './seal'

const hex = (bytes: Uint8Array): string => b4a.toString(bytes, 'hex')

const invite: DeviceInvite = {
  type: 'invite',
  displayName: 'MacBook',
  deviceType: 'laptop',
  topic: hex(crypto.randomBytes(32)),
  fileCount: 4,
  textCount: 0,
  totalSize: 1_200_000
}

describe('push keys', () => {
  it('gives each side of a pair its own topic', () => {
    const rendezvous = hex(crypto.randomBytes(32))
    const alice = hex(crypto.randomBytes(32))
    const bob = hex(crypto.randomBytes(32))
    expect(b4a.equals(derivePushTopic(rendezvous, alice), derivePushTopic(rendezvous, bob))).toBe(
      false
    )
  })

  it('treats key case the same', () => {
    const rendezvous = hex(crypto.randomBytes(32))
    const recipient = hex(crypto.randomBytes(32))
    expect(
      b4a.equals(
        derivePushTopic(rendezvous, recipient),
        derivePushTopic(rendezvous, recipient.toUpperCase())
      )
    ).toBe(true)
  })

  it('keeps the topic and the encryption key unrelated', () => {
    const rendezvous = hex(crypto.randomBytes(32))
    const recipient = hex(crypto.randomBytes(32))
    expect(
      b4a.equals(derivePushTopic(rendezvous, recipient), derivePushKey(rendezvous, recipient))
    ).toBe(false)
  })

  it('gives each side of a pair its own encryption key', () => {
    const rendezvous = hex(crypto.randomBytes(32))
    const alice = hex(crypto.randomBytes(32))
    const bob = hex(crypto.randomBytes(32))
    const sealed = sealInvite(derivePushKey(rendezvous, bob), invite, 0)
    expect(unsealInvite(derivePushKey(rendezvous, alice), sealed)).toBeNull()
  })
})

describe('sealInvite', () => {
  it('round-trips an invite with its send time', () => {
    const key = derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32)))
    expect(unsealInvite(key, sealInvite(key, invite, 1234))).toEqual({ invite, sentAt: 1234 })
  })

  it('rejects the wrong key', () => {
    const sealed = sealInvite(
      derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32))),
      invite,
      0
    )
    expect(
      unsealInvite(derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32))), sealed)
    ).toBeNull()
  })

  it('rejects tampered ciphertext', () => {
    const key = derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32)))
    const sealed = sealInvite(key, invite, 0)
    sealed[sealed.byteLength - 1] ^= 1
    expect(unsealInvite(key, sealed)).toBeNull()
  })

  it('rejects payloads that are too short', () => {
    expect(
      unsealInvite(
        derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32))),
        b4a.alloc(10)
      )
    ).toBeNull()
  })

  it('rejects messages that are not invites', () => {
    const key = derivePushKey(hex(crypto.randomBytes(32)), hex(crypto.randomBytes(32)))
    const notInvite = { type: 'invite-response', topic: invite.topic, response: 'declined' }
    expect(unsealInvite(key, sealInvite(key, notInvite as unknown as DeviceInvite, 0))).toBeNull()
  })
})
