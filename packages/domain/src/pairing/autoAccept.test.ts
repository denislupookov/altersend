import { describe, expect, it } from 'vitest'
import { initialTransferSessionState } from '../transfer/reducer'
import type { IncomingInvite, TransferSessionState } from '../transfer/types'
import type { IncomingFileOffer, RememberedPeer } from '@altersend/core'
import { canAutoAcceptInvite } from './autoAccept'

const PUBKEY = 'a'.repeat(64)

const peer = (remoteDevicePubkey: string): RememberedPeer => ({
  remoteDevicePubkey,
  rendezvousTopic: 'c'.repeat(64),
  displayName: 'My Laptop',
  deviceType: 'laptop',
  isMine: true,
  autoAccept: true,
  blocked: false,
  pairedAt: 1,
  lastSeenAt: 2
})

const invite: IncomingInvite = {
  remoteDevicePubkey: PUBKEY,
  displayName: 'My Laptop',
  deviceType: 'laptop',
  topic: 'b'.repeat(64)
}

const offer: IncomingFileOffer = {
  id: 'file-1',
  transferId: 'transfer-1',
  name: 'a.bin',
  path: 'a.bin',
  size: 10,
  kind: 'file'
}

const make = (overrides: Partial<TransferSessionState> = {}): TransferSessionState => ({
  ...initialTransferSessionState,
  peers: [peer(PUBKEY)],
  ...overrides
})

describe('canAutoAcceptInvite', () => {
  it('accepts an invite from a paired device when enabled', () => {
    expect(canAutoAcceptInvite(make(), invite, true)).toBe(true)
  })

  it('matches the paired device regardless of key casing', () => {
    const state = make({ peers: [peer(PUBKEY.toUpperCase())] })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(true)
  })

  it('never accepts while disabled', () => {
    expect(canAutoAcceptInvite(make(), invite, false)).toBe(false)
  })

  it('ignores invites from devices that are not paired', () => {
    expect(canAutoAcceptInvite(make({ peers: [] }), invite, true)).toBe(false)
  })

  it('leaves the decision to the user while sharing or connected to a peer', () => {
    expect(canAutoAcceptInvite(make({ role: 'sender' }), invite, true)).toBe(false)
    expect(
      canAutoAcceptInvite(
        make({ role: 'receiver', connectionState: 'peer-connected' }),
        invite,
        true
      )
    ).toBe(false)
  })

  it('asks while another download is running', () => {
    const state = make({
      role: 'receiver',
      connectionState: 'peer-connected',
      incomingFileOffers: [offer],
      receiveDownloadStates: {
        [offer.id]: { status: 'downloading', bytesTransferred: 1, totalBytes: 10 }
      },
      transferPeerKey: 'peer-1',
      remember: { ...initialTransferSessionState.remember, peerDevices: { 'peer-1': PUBKEY } }
    })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(false)
  })

  it('replaces files nobody started downloading when their sender shares something new', () => {
    const state = make({
      role: 'receiver',
      connectionState: 'peer-connected',
      incomingFileOffers: [offer],
      transferPeerKey: 'peer-1',
      remember: { ...initialTransferSessionState.remember, peerDevices: { 'peer-1': PUBKEY } }
    })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(true)
    expect(canAutoAcceptInvite({ ...state, transferPeerKey: 'peer-2' }, invite, true)).toBe(false)
  })

  it('replaces a transfer that is already finished', () => {
    const state = make({
      role: 'receiver',
      connectionState: 'peer-connected',
      incomingFileOffers: [offer],
      receiveDownloadStates: {
        [offer.id]: { status: 'completed', bytesTransferred: 10, totalBytes: 10 }
      }
    })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(true)
  })

  it('replaces a transfer the sender has ended', () => {
    const state = make({
      role: 'receiver',
      connectionState: 'peer-connected',
      incomingFileOffers: [offer],
      sessionEndedByPeer: true
    })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(true)
  })

  it('replaces a receive session that never reached a peer', () => {
    expect(
      canAutoAcceptInvite(make({ role: 'receiver', connectionState: 'joining' }), invite, true)
    ).toBe(true)
    expect(
      canAutoAcceptInvite(make({ role: 'receiver', connectionState: 'joined' }), invite, true)
    ).toBe(true)
  })

  it('leaves the decision to the user while files are staged to send', () => {
    const state = make({
      selectedFiles: [{ path: '/files/a.txt', name: 'a.txt', size: 1, kind: 'file' }]
    })
    expect(canAutoAcceptInvite(state, invite, true)).toBe(false)
  })
})
