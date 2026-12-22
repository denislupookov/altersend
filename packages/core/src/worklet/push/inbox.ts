import b4a from 'b4a'
import c from 'compact-encoding'
import type { DeviceIdentity } from '../identity/device-identity-store'
import type { RememberedPeer } from '../peers/remembered-peer'
import { normalizeKey } from '../peers/normalize-key'
import { createInviteReceivedEvent, type TransferIPCMessage } from '../rpc/events'
import { BadRequestError, type PushRouteInfo } from '../rpc/protocol'
import { pushPayloadEncoding, type PushPayload } from './encoding'
import { derivePushKey, derivePushTopic } from './keys'
import { unsealInvite } from './seal'

export const PUSH_INVITE_TTL_MS = 15 * 60_000
const CLOCK_SKEW_MS = 5 * 60_000

export interface PushInboxDeps {
  deviceIdentityStore: { getOrCreate(): Promise<DeviceIdentity> }
  rememberedStore: { tryList(): Promise<RememberedPeer[] | null> }
  emit: (event: TransferIPCMessage) => void
  now?: () => number
}

interface PushRoute {
  peer: RememberedPeer
  topic: Uint8Array
  recipient: string
}

export class PushInbox {
  private readonly deps: PushInboxDeps
  private readonly handledTopics = new Set<string>()

  constructor(deps: PushInboxDeps) {
    this.deps = deps
  }

  markHandled(topic: string): void {
    this.handledTopics.add(topic)
  }

  async directory(): Promise<PushRouteInfo[]> {
    const routes = await this.routes()
    if (!routes) throw new Error('PushInbox: paired devices are unavailable')
    return routes.map((route) => ({
      topic: b4a.toString(route.topic, 'hex'),
      key: b4a.toString(derivePushKey(route.peer.rendezvousTopic, route.recipient), 'hex'),
      deviceName: route.peer.displayName
    }))
  }

  async open(payloadBase64: string): Promise<boolean> {
    if (typeof payloadBase64 !== 'string' || payloadBase64.length === 0) {
      throw new BadRequestError('openPushInvite: payload required')
    }
    const push = decodePushPayload(payloadBase64)
    if (!push) return false

    const routes = await this.routes()
    const route = routes?.find((candidate) => b4a.equals(candidate.topic, push.discoveryKey))
    if (!route) return false

    const sealed = unsealInvite(
      derivePushKey(route.peer.rendezvousTopic, route.recipient),
      push.payload
    )
    if (!sealed || !this.isFresh(sealed.sentAt)) return false
    const { invite } = sealed
    if (this.handledTopics.has(invite.topic)) return false
    this.markHandled(invite.topic)

    this.deps.emit(
      createInviteReceivedEvent({
        remoteDevicePubkey: normalizeKey(route.peer.remoteDevicePubkey),
        displayName: route.peer.displayName,
        deviceType: invite.deviceType,
        topic: invite.topic,
        ...(invite.fileCount !== undefined ? { fileCount: invite.fileCount } : {}),
        ...(invite.textCount !== undefined ? { textCount: invite.textCount } : {}),
        ...(invite.totalSize !== undefined ? { totalSize: invite.totalSize } : {})
      })
    )
    return true
  }

  private isFresh(sentAt: number): boolean {
    const now = (this.deps.now ?? Date.now)()
    return sentAt <= now + CLOCK_SKEW_MS && now - sentAt <= PUSH_INVITE_TTL_MS
  }

  private async routes(): Promise<PushRoute[] | null> {
    const [identity, peers] = await Promise.all([
      this.deps.deviceIdentityStore.getOrCreate(),
      this.deps.rememberedStore.tryList()
    ])
    if (!peers) return null
    const recipient = b4a.toString(identity.publicKey, 'hex')
    return peers
      .filter((peer) => !peer.blocked)
      .map((peer) => ({ peer, topic: derivePushTopic(peer.rendezvousTopic, recipient), recipient }))
  }
}

function decodePushPayload(payloadBase64: string): PushPayload | null {
  try {
    return c.decode(pushPayloadEncoding, b4a.from(payloadBase64, 'base64'))
  } catch {
    return null
  }
}
