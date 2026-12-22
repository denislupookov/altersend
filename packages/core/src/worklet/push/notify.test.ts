import { describe, it, expect } from 'vitest'
import type { RememberedPeer } from '../peers/remembered-peer'
import type { DeviceType } from '../identity/device-type'
import { canReceivePush, notifyOfflinePeer } from './notify'

function peerOfType(deviceType: DeviceType): RememberedPeer {
  return {
    remoteDevicePubkey: 'a'.repeat(64),
    rendezvousTopic: 'b'.repeat(64),
    displayName: 'Device',
    deviceType,
    isMine: true,
    autoAccept: false,
    blocked: false,
    pairedAt: 0,
    lastSeenAt: 0
  }
}

describe('push targets', () => {
  it('pushes only to phones and tablets', () => {
    expect(canReceivePush(peerOfType('phone'))).toBe(true)
    expect(canReceivePush(peerOfType('tablet'))).toBe(true)
    expect(canReceivePush(peerOfType('laptop'))).toBe(false)
    expect(canReceivePush(peerOfType('desktop'))).toBe(false)
    expect(canReceivePush(peerOfType('unknown'))).toBe(false)
  })

  it('reports a desktop peer as not notified', async () => {
    const invite = {
      type: 'invite' as const,
      displayName: 'Phone',
      deviceType: 'phone' as const,
      topic: 'c'.repeat(64)
    }
    expect(
      await notifyOfflinePeer(peerOfType('desktop'), invite, new AbortController().signal)
    ).toBe(false)
  })
})
