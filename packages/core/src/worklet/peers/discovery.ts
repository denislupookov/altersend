import b4a from 'b4a'
import crypto from 'hypercore-crypto'
import Hyperswarm, {
  type NoiseKeyPair,
  type PeerInfo,
  type PeerSocket,
  type SwarmTopic
} from 'hyperswarm'
import { PeerControlChannel } from '../transfer/control-channel'
import type {
  DeviceInvite,
  DeviceInviteResponse,
  PeerControlMessage
} from '../transfer/control-channel'
import type { DeviceIdentity } from '../identity/device-identity-store'
import type { RememberedPeer } from './remembered-peer'
import {
  createInviteReceivedEvent,
  createInviteResponseReceivedEvent,
  type TransferIPCMessage
} from '../rpc/events'
import { BadRequestError, type InviteDeviceReply, type InviteResponseReply } from '../rpc/protocol'
import { relayThrough } from '../relay/config'
import { TopicSearch } from '../transfer/topic-search'
import { normalizeKey } from './normalize-key'

export const INVITE_WAIT_MS = 30_000
export const PUSH_GRACE_MS = 5_000

export interface DiscoverySwarm {
  on(event: 'connection', listener: (socket: PeerSocket, info: PeerInfo) => void): unknown
  on(event: 'ban', listener: (info: PeerInfo) => void): unknown
  join(discoveryKey: Uint8Array, opts?: { server?: boolean; client?: boolean }): SwarmTopic
  destroy(): Promise<void>
}

type CreateDiscoverySwarm = (opts: {
  keyPair: NoiseKeyPair
  firewall: (remotePublicKey: Uint8Array) => boolean
  relayThrough: (force: boolean, swarm: unknown) => Uint8Array[] | null
}) => DiscoverySwarm

export interface DiscoveryDeps {
  deviceIdentityStore: { getOrCreate(): Promise<DeviceIdentity> }
  rememberedStore: {
    list(): Promise<RememberedPeer[]>
    get(pubkeyHex: string): Promise<RememberedPeer | null>
    touch(pubkeyHex: string, lastSeenAt: number): Promise<RememberedPeer | null>
  }
  emit: (event: TransferIPCMessage) => void
  createSwarm?: CreateDiscoverySwarm
  notifyOffline?: (
    peer: RememberedPeer,
    invite: DeviceInvite,
    signal: AbortSignal
  ) => Promise<boolean>
}

interface DiscoverySession {
  socket: PeerSocket
  control: PeerControlChannel
}

interface SessionWaiter {
  resolve: (session: DiscoverySession | null) => void
  timer: ReturnType<typeof setTimeout>
}

export class DiscoveryCoordinator {
  private readonly deps: DiscoveryDeps
  private swarm: DiscoverySwarm | null = null
  private readonly sessions = new Map<string, DiscoverySession>()
  private readonly sessionWaiters = new Map<string, Set<SessionWaiter>>()
  private readonly joinedTopics = new Map<string, SwarmTopic>()
  private readonly knownPubkeys = new Set<string>()
  private readonly pushAborts = new Set<AbortController>()
  private starting: Promise<void> | null = null

  constructor(deps: DiscoveryDeps) {
    this.deps = deps
  }

  start(): Promise<void> {
    if (this.starting) return this.starting
    this.starting = this.doStart().catch((err) => {
      this.starting = null
      console.warn('DiscoveryCoordinator: start failed', err)
    })
    return this.starting
  }

  private async doStart(): Promise<void> {
    const identity = await this.deps.deviceIdentityStore.getOrCreate()
    const peers = await this.deps.rememberedStore.list()
    for (const peer of peers) this.knownPubkeys.add(normalizeKey(peer.remoteDevicePubkey))

    if (this.swarm) return
    const createSwarm = this.deps.createSwarm ?? ((opts) => new Hyperswarm(opts))
    this.swarm = createSwarm({
      keyPair: { publicKey: identity.publicKey, secretKey: identity.secretKey },
      firewall: (remotePublicKey) =>
        !this.knownPubkeys.has(normalizeKey(b4a.toString(remotePublicKey, 'hex'))),
      relayThrough
    })
    this.swarm.on('connection', (socket, info) => {
      this.handleConnection(socket, info)
    })
    this.swarm.on('ban', (info) => info.ban(false))
    for (const peer of peers) this.joinTopic(peer.rendezvousTopic)
  }

  async refresh(): Promise<void> {
    if (!this.swarm) return this.start()
    const peers = await this.deps.rememberedStore.list()
    for (const peer of peers) {
      this.knownPubkeys.add(normalizeKey(peer.remoteDevicePubkey))
      this.joinTopic(peer.rendezvousTopic)
    }
  }

  async invite(
    remoteDevicePubkey: string,
    topic: string,
    fileCount?: number,
    textCount?: number,
    totalSize?: number
  ): Promise<InviteDeviceReply> {
    if (typeof remoteDevicePubkey !== 'string' || remoteDevicePubkey.length === 0) {
      throw new BadRequestError('inviteDevice: remoteDevicePubkey required')
    }
    if (typeof topic !== 'string' || topic.length === 0) {
      throw new BadRequestError('inviteDevice: topic required')
    }
    const peer = await this.deps.rememberedStore.get(remoteDevicePubkey)
    if (!peer) throw new BadRequestError('inviteDevice: unknown device')

    await this.start()
    this.knownPubkeys.add(normalizeKey(peer.remoteDevicePubkey))
    this.joinTopic(peer.rendezvousTopic)

    const identity = await this.deps.deviceIdentityStore.getOrCreate()
    const message: DeviceInvite = {
      type: 'invite',
      displayName: identity.displayName,
      deviceType: identity.deviceType,
      topic,
      ...(fileCount !== undefined ? { fileCount } : {}),
      ...(textCount !== undefined ? { textCount } : {}),
      ...(totalSize !== undefined ? { totalSize } : {})
    }

    const abort = new AbortController()
    const push: { pending: Promise<boolean> | null } = { pending: null }
    const pushTimer = setTimeout(() => {
      push.pending = this.notifyOffline(peer, message, abort)
    }, PUSH_GRACE_MS)
    const session = await this.findSession(peer)
    clearTimeout(pushTimer)

    if (session) {
      abort.abort()
      session.control.send(message)
      return { delivered: true }
    }
    if (abort.signal.aborted || !push.pending) return { delivered: false }
    const notified = await push.pending
    if (abort.signal.aborted || !notified) return { delivered: false }
    return { delivered: false, notified }
  }

  private notifyOffline(
    peer: RememberedPeer,
    invite: DeviceInvite,
    abort: AbortController
  ): Promise<boolean> {
    const notify = this.deps.notifyOffline
    if (!notify) return Promise.resolve(false)
    this.pushAborts.add(abort)
    return notify(peer, invite, abort.signal)
      .catch((err: unknown) => {
        console.warn('DiscoveryCoordinator: push notification failed', err)
        return false
      })
      .finally(() => this.pushAborts.delete(abort))
  }

  async respondToInvite(
    remoteDevicePubkey: string,
    topic: string,
    response: DeviceInviteResponse['response']
  ): Promise<InviteResponseReply> {
    if (typeof remoteDevicePubkey !== 'string' || remoteDevicePubkey.length === 0) {
      throw new BadRequestError('respondToInvite: remoteDevicePubkey required')
    }
    if (typeof topic !== 'string' || topic.length === 0) {
      throw new BadRequestError('respondToInvite: topic required')
    }
    if (response !== 'declined') {
      throw new BadRequestError('respondToInvite: unsupported response')
    }

    const peer = await this.deps.rememberedStore.get(remoteDevicePubkey)
    if (!peer) throw new BadRequestError('respondToInvite: unknown device')

    await this.start()
    this.knownPubkeys.add(normalizeKey(peer.remoteDevicePubkey))
    this.joinTopic(peer.rendezvousTopic)

    const session = await this.findSession(peer)
    if (!session) return { delivered: false }

    session.control.send({ type: 'invite-response', topic, response })
    return { delivered: true }
  }

  forget(remoteDevicePubkey: string): void {
    const key = normalizeKey(remoteDevicePubkey)
    this.knownPubkeys.delete(key)
    const session = this.sessions.get(key)
    if (!session) return
    this.sessions.delete(key)
    try {
      session.socket.destroy()
    } catch {}
  }

  cancelWaiters(): void {
    for (const abort of this.pushAborts) abort.abort()
    this.pushAborts.clear()
    for (const waiters of this.sessionWaiters.values()) {
      for (const waiter of waiters) {
        clearTimeout(waiter.timer)
        waiter.resolve(null)
      }
    }
    this.sessionWaiters.clear()
  }

  async stop(): Promise<void> {
    this.starting = null
    this.cancelWaiters()
    for (const { socket } of this.sessions.values()) {
      try {
        socket.destroy()
      } catch {}
    }
    this.sessions.clear()
    this.joinedTopics.clear()
    const swarm = this.swarm
    this.swarm = null
    if (swarm) await swarm.destroy().catch(() => {})
  }

  private joinTopic(topicHex: string): void {
    if (!this.swarm || this.joinedTopics.has(topicHex)) return
    const discovery = crypto.discoveryKey(b4a.from(topicHex, 'hex'))
    this.joinedTopics.set(topicHex, this.swarm.join(discovery, { server: true, client: true }))
  }

  private handleConnection(socket: PeerSocket, info: PeerInfo): void {
    const remotePubkey = normalizeKey(b4a.toString(info.publicKey, 'hex'))
    if (!this.knownPubkeys.has(remotePubkey)) {
      try {
        socket.destroy()
      } catch {}
      return
    }

    const control = PeerControlChannel.create(socket, (message) =>
      this.onControlMessage(remotePubkey, message)
    )
    if (!control) {
      try {
        socket.destroy()
      } catch {}
      return
    }

    const previous = this.sessions.get(remotePubkey)
    if (previous && previous.socket !== socket) {
      try {
        previous.socket.destroy()
      } catch {}
    }
    const session = { socket, control }
    this.sessions.set(remotePubkey, session)
    this.resolveSessionWaiters(remotePubkey, session)
    void this.deps.rememberedStore.touch(remotePubkey, Date.now()).catch(() => {})

    const drop = () => {
      if (this.sessions.get(remotePubkey)?.socket === socket) this.sessions.delete(remotePubkey)
    }
    socket.on('close', drop)
    socket.on('error', drop)
  }

  private onControlMessage(remotePubkey: string, message: PeerControlMessage): void {
    if (message.type === 'invite') {
      this.emitInviteReceived(remotePubkey, message)
      return
    }
    if (message.type === 'invite-response') {
      this.deps.emit(
        createInviteResponseReceivedEvent({
          remoteDevicePubkey: remotePubkey,
          topic: message.topic,
          response: message.response
        })
      )
    }
  }

  private emitInviteReceived(remotePubkey: string, message: DeviceInvite): void {
    this.deps.rememberedStore
      .get(remotePubkey)
      .catch((err) => {
        console.warn('DiscoveryCoordinator: remembered peer lookup failed', err)
        return null
      })
      .then((peer) => {
        this.deps.emit(
          createInviteReceivedEvent({
            remoteDevicePubkey: remotePubkey,
            displayName: peer?.displayName ?? message.displayName,
            deviceType: message.deviceType,
            topic: message.topic,
            ...(message.fileCount !== undefined ? { fileCount: message.fileCount } : {}),
            ...(message.textCount !== undefined ? { textCount: message.textCount } : {}),
            ...(message.totalSize !== undefined ? { totalSize: message.totalSize } : {})
          })
        )
      })
  }

  private findSession(peer: RememberedPeer): Promise<DiscoverySession | null> {
    const remotePubkey = normalizeKey(peer.remoteDevicePubkey)
    const topic = this.joinedTopics.get(peer.rendezvousTopic)
    const search = new TopicSearch(
      () => (topic ? [topic] : []),
      () => this.sessions.has(remotePubkey)
    )
    if (!this.sessions.has(remotePubkey)) {
      search.lookNow()
      search.start()
    }
    return this.waitForSession(remotePubkey).finally(() => search.stop())
  }

  private waitForSession(remotePubkey: string): Promise<DiscoverySession | null> {
    const existing = this.sessions.get(remotePubkey)
    if (existing) return Promise.resolve(existing)
    return new Promise((resolve) => {
      const waiters = this.sessionWaiters.get(remotePubkey) ?? new Set<SessionWaiter>()
      this.sessionWaiters.set(remotePubkey, waiters)
      const waiter: SessionWaiter = {
        resolve,
        timer: setTimeout(() => {
          waiters.delete(waiter)
          if (waiters.size === 0) this.sessionWaiters.delete(remotePubkey)
          resolve(null)
        }, INVITE_WAIT_MS)
      }
      waiters.add(waiter)
    })
  }

  private resolveSessionWaiters(remotePubkey: string, session: DiscoverySession): void {
    const waiters = this.sessionWaiters.get(remotePubkey)
    if (!waiters) return
    this.sessionWaiters.delete(remotePubkey)
    for (const waiter of waiters) {
      clearTimeout(waiter.timer)
      waiter.resolve(session)
    }
  }
}
