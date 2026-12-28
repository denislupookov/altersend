import crypto from 'hypercore-crypto'
import {
  createErrorEvent,
  createRoleEvent,
  createStatusEvent,
  TRANSFER_ERROR_CODES,
  type TransferErrorCode,
  type TransferIPCMessage,
  type TransferRole,
  type TransferStatus,
  type StatusEvent
} from '../rpc/events'
import { BadRequestError, type PushRouteInfo } from '../rpc/protocol'
import type {
  DisconnectReply,
  DownloadFileRequest,
  DownloadFilesReply,
  HostReply,
  InviteDeviceInput,
  InviteDeviceReply,
  InviteResponseInput,
  InviteResponseReply,
  InitDeviceSecretReply,
  JoinReply,
  RememberVoteInput,
  RememberVoteReply,
  RenamePeerInput,
  HeldSeed,
  PlanLimits,
  RemoveSeedInput,
  RemoveSeedReply,
  SeedAccountReply,
  SeedTransferInput,
  SeedTransferReply,
  SetRelayConfigInput,
  SetRelayConfigReply,
  TestCustomRelayReply,
  NetworkCheckReply,
  ShareFileRequest,
  ShareFilesReply,
  TransferRPC
} from '../rpc/protocol'
import {
  type DownloadComplete,
  type DownloadFailed,
  type DownloadProgress,
  type DownloadRequest,
  type PeerControlMessage,
  type TextOffer,
  type TransferOffer,
  type TransferReady,
  type TransferStart
} from './control-channel'
import { MAX_FILES_PER_TRANSFER } from './control-validation'
import {
  createDownloadCompleteMessage,
  createDownloadFailedMessage,
  createDownloadProgressMessage,
  createDownloadRequestMessage,
  createDownloadStartEvent,
  createDownloadStatusEvent,
  createPeerDownloadStatusEvent,
  getDownloadFailureMessage,
  type PeerDownloadStatus
} from './download-events'
import type { DownloadLifecycleEvent, DownloaderCallbacks } from './download-events'
import { PeerIdentityStore } from './peer-identity-store'
import { TransferSender } from './sender'
import { TransferReceiver } from './receiver'
import { DownloadSources } from './download-sources'
import { PeerAuth } from './peer-auth'
import { TransferSwarm, type PeerSession } from './swarm'
import { isValidHexKey } from './utils'
import {
  DeviceIdentityStore,
  type DeviceIdentityDefaults,
  type DeviceSecretInit
} from '../identity/device-identity-store'
import { RememberedPeerStore } from '../peers/store'
import { MAX_DISPLAY_NAME_LEN, type RememberedPeer } from '../peers/remembered-peer'
import { RememberCoordinator } from '../peers/remember-coordinator'
import { RecognitionCoordinator } from '../peers/recognition-coordinator'
import { DiscoveryCoordinator } from '../peers/discovery'
import { PairingCoordinator } from '../peers/pairing-coordinator'
import { configureRelay, proToken, relayConfigSummary, setRelayRole } from '../relay/config'
import { applyCustomRelay } from '../relay/conf'
import { testCustomRelayConnection } from '../relay/testConnection'
import { checkNetwork as runNetworkCheck } from '../relay/networkCheck'
import { upgradeWebRelay } from '../relay/upgradeWebRelay'
import { PushInbox } from '../push/inbox'
import { notifyOfflinePeer } from '../push/notify'
import { isSeeder, seedingAvailable } from '../seed/config'
import { SeedCoordinator, type CurrentShare } from '../seed/seed-coordinator'

function createTransferId(): string {
  return crypto.randomBytes(16).toString('hex')
}

async function tryAsync(label: string, op: () => Promise<unknown>): Promise<void> {
  try {
    await op()
  } catch (err) {
    console.warn(`TransferOrchestrator: ${label} failed`, err)
  }
}

function tryAsyncWithin(label: string, ms: number, op: () => Promise<unknown>): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      console.warn(`TransferOrchestrator: ${label} timed out after ${ms}ms`)
      resolve()
    }, ms)
    tryAsync(label, op).then(() => {
      clearTimeout(timer)
      resolve()
    })
  })
}

const LIFECYCLE_TEARDOWN_TIMEOUT_MS = 5000
const SESSION_END_FLUSH_MS = 150

export class TransferOrchestrator implements TransferRPC {
  private readonly emitIPC: (message: TransferIPCMessage | PeerControlMessage) => void
  private readonly sender = new TransferSender()
  private readonly receiver = new TransferReceiver()
  private readonly sources: DownloadSources
  private readonly seeds: SeedCoordinator

  private readonly swarm: TransferSwarm

  private activeTransfer: TransferStart | null = null
  private activeTransferReady: TransferReady | null = null
  private readonly pendingServes = new Map<string, DownloadRequest[]>()
  private readonly auth: PeerAuth
  private role: TransferRole | null = null
  private interruptedDownloads: string[] = []
  private currentTopic: string | null = null
  private onlineCopyExpiresAt = 0
  private suspended: boolean = false
  private lifecycleQueue: Promise<unknown> = Promise.resolve()
  private readonly inflight = new Set<AbortController>()

  private readonly deviceIdentityStore: DeviceIdentityStore
  private readonly rememberedStore: RememberedPeerStore
  private readonly recognition: RecognitionCoordinator
  private readonly remember: RememberCoordinator
  private readonly discovery: DiscoveryCoordinator
  private readonly pushInbox: PushInbox

  private readonly pairing: PairingCoordinator

  constructor(
    emitIPC: (message: TransferIPCMessage | PeerControlMessage) => void,
    identityRoot: string,
    identityDefaults: DeviceIdentityDefaults = {},
    uploadsRoot: string = `${identityRoot}/uploads`
  ) {
    this.emitIPC = emitIPC
    this.seeds = new SeedCoordinator({
      uploadsRoot,
      sender: this.sender,
      currentShare: () => this.currentShare(),
      onOnlineCopyChanged: (topic, expiresAt) => this.tellReceivers(topic, expiresAt),
      sendStatus: (state, extra) => this.sendStatus(state, extra)
    })
    this.deviceIdentityStore = new DeviceIdentityStore(identityRoot, identityDefaults)
    this.rememberedStore = new RememberedPeerStore(identityRoot)
    const identityStore = new PeerIdentityStore(identityRoot)
    this.swarm = new TransferSwarm(
      {
        onPeerConnected: (session) => {
          if (this.suspended) return
          this.onPeerConnected(session)
        },
        onPeerDisconnected: (peerKey, count) => {
          if (this.suspended) return
          this.onPeerDisconnected(peerKey, count)
        },
        onControlMessage: (message, session) => {
          if (this.suspended) return
          this.onControlMessage(message, session)
        },
        onConnectionType: (peerKey, connectionType) => {
          if (this.suspended) return
          this.sendStatus('connection-type', { peer: peerKey, connectionType })
        },
        onRelayBusy: () => {
          if (this.suspended) return
          this.sendStatus('relay-busy')
        },
        onConnectProgress: ({ stage, reason }) => {
          if (this.suspended) return
          this.sendStatus('connect-progress', { connectStage: stage, connectReason: reason })
        }
      },
      { identityStore, drive: true }
    )
    this.auth = new PeerAuth({
      role: () => this.role,
      currentTopic: () => this.currentTopic,
      onReceiverAuthed: (session, isNew) => {
        this.sendStatus('peer-authenticated', { peer: session.peerKey })
        if (isNew) this.releaseOffers(session)
      },
      onTimeout: (peerKey) => this.sendStatus('peer-unauthenticated', { peer: peerKey })
    })
    this.sources = new DownloadSources({
      role: () => this.role,
      currentTopic: () => this.currentTopic,
      getSession: (peerKey) => this.swarm.getSession(peerKey),
      emitOffer: (offer) => this.emitIPC(offer)
    })
    this.discovery = new DiscoveryCoordinator({
      deviceIdentityStore: this.deviceIdentityStore,
      rememberedStore: this.rememberedStore,
      emit: (event) => {
        if (event.type === 'invite-received') this.pushInbox.markHandled(event.topic)
        this.emitIPC(event)
      },
      notifyOffline: notifyOfflinePeer
    })

    this.pushInbox = new PushInbox({
      deviceIdentityStore: this.deviceIdentityStore,
      rememberedStore: this.rememberedStore,
      emit: (event) => this.emitIPC(event)
    })

    this.recognition = new RecognitionCoordinator({
      deviceIdentityStore: this.deviceIdentityStore,
      rememberedStore: this.rememberedStore,
      sendTo: (peerKey, message) => this.swarm.sendTo(peerKey, message),
      getHandshakeHash: (peerKey) => this.swarm.getHandshakeHash(peerKey),
      emit: (event) => this.emitIPC(event)
    })

    this.remember = new RememberCoordinator({
      deviceIdentityStore: this.deviceIdentityStore,
      rememberedStore: this.rememberedStore,
      sendTo: (peerKey, message) => this.swarm.sendTo(peerKey, message),
      getHandshakeHash: (peerKey) => this.swarm.getHandshakeHash(peerKey),
      emit: (event) => {
        this.emitIPC(event)
        if (event.type === 'remember-confirmed') void this.discovery.refresh()
      }
    })

    this.pairing = new PairingCoordinator({
      identityStore,
      deviceIdentityStore: this.deviceIdentityStore,
      rememberedStore: this.rememberedStore,
      emit: (event) => this.emitIPC(event),
      onRememberConfirmed: () => void this.discovery.refresh()
    })

    this.discovery.start()
  }

  hostPairing(): Promise<HostReply> {
    return this.pairing.host()
  }

  joinPairing(topic: string): Promise<JoinReply> {
    return this.pairing.join(topic)
  }

  private onPeerConnected(session: PeerSession): void {
    if (this.role === 'sender' && isSeeder(session.peerKey)) {
      this.sources.addSeeder(session.peerKey)
      return
    }
    this.sendStatus('peer-connected', { peer: session.peerKey, peers: this.deviceCount() })
    this.recognition.onPeerConnected(session.peerKey)
    session.controlChannel.send({ type: 'pro-status', pro: proToken() !== null })
    this.auth.challenge(session)
  }

  private deviceCount(connected = this.swarm.peerCount): number {
    return this.role === 'sender' ? connected - this.sources.seederCount : connected
  }

  rememberVote(input: RememberVoteInput): Promise<RememberVoteReply> {
    return this.remember.vote(input)
  }

  peersList(): Promise<RememberedPeer[]> {
    return this.rememberedStore.list()
  }

  async forgetPeer(pubkey: string): Promise<void> {
    await this.rememberedStore.forget(pubkey)
    this.discovery.forget(pubkey)
  }

  renamePeer(input: RenamePeerInput): Promise<RememberedPeer | null> {
    if (!input || typeof input !== 'object') throw new BadRequestError('Missing rename input')
    if (!isValidHexKey(input.remoteDevicePubkey)) {
      throw new BadRequestError('Invalid remoteDevicePubkey')
    }
    if (typeof input.displayName !== 'string') throw new BadRequestError('Missing displayName')
    const displayName = input.displayName.trim()
    if (displayName.length === 0) throw new BadRequestError('Missing displayName')
    if (displayName.length > MAX_DISPLAY_NAME_LEN) {
      throw new BadRequestError('displayName is too long')
    }
    return this.rememberedStore.rename(input.remoteDevicePubkey, displayName)
  }

  async initDeviceSecret(init: DeviceSecretInit): Promise<InitDeviceSecretReply> {
    const secretKey = await this.deviceIdentityStore.provideSecret(init)
    return { secretKey }
  }

  inviteDevice(input: InviteDeviceInput): Promise<InviteDeviceReply> {
    return this.discovery.invite(
      input.remoteDevicePubkey,
      input.topic,
      input.fileCount,
      input.textCount,
      input.totalSize
    )
  }

  respondToInvite(input: InviteResponseInput): Promise<InviteResponseReply> {
    return this.discovery.respondToInvite(input.remoteDevicePubkey, input.topic, input.response)
  }

  pushRoutes(): Promise<PushRouteInfo[]> {
    return this.pushInbox.directory()
  }

  openPushInvite(payload: string): Promise<boolean> {
    return this.pushInbox.open(payload)
  }

  private onPeerDisconnected(peerKey: string | null, connectedCount: number): void {
    const isOnlineSource = peerKey !== null && this.sources.removeSeeder(peerKey)
    if (this.role === 'sender' && isOnlineSource) return
    const remainingCount = this.deviceCount(connectedCount)
    if (peerKey) {
      this.pendingServes.delete(peerKey)
      this.auth.forget(peerKey)
      this.recognition.onPeerDisconnected(peerKey)
      this.remember.onPeerDisconnected(peerKey)
      this.sendStatus('peer-disconnected', { peer: peerKey, peers: remainingCount })
    }
    this.sendStatus(remainingCount > 0 ? 'peer-connected' : 'joined', { peers: remainingCount })
    if (!peerKey || isOnlineSource || this.sources.fallBackToSeeder(peerKey)) return
    if (this.role === 'receiver' && this.hasOnlineCopy()) this.swarm.lookAgain()
  }

  private hasOnlineCopy(): boolean {
    return Date.now() < this.onlineCopyExpiresAt
  }

  private onControlMessage(message: PeerControlMessage, session: PeerSession): void {
    if (message.type === 'hello') {
      this.sendStatus('peer-client', { peer: session.peerKey, client: message.client })
      return
    }
    if (message.type === 'challenge') {
      this.auth.answer(message, session)
      return
    }
    if (message.type === 'auth') {
      this.auth.verify(message, session)
      return
    }
    const authed = this.auth.isAuthed(session.peerKey)
    if (message.type === 'web-relay') {
      if (!authed) return

      upgradeWebRelay(message.cid, message.host).catch((err) => {
        console.warn('[pro] web relay upgrade rejected', err instanceof Error ? err.message : err)
      })
      return
    }
    if (message.type === 'session-end') {
      if (!authed || this.sources.fallBackToSeeder(session.peerKey) || this.hasOnlineCopy()) return
      this.sendStatus('peer-session-ended', { peer: session.peerKey })
      return
    }
    if (message.type === 'online-copy') {
      if (!authed || this.role !== 'receiver') return
      this.onlineCopyExpiresAt = message.expiresAt
      if (this.hasOnlineCopy()) this.swarm.lookAgain()
      return
    }
    if (message.type === 'seeded-share') {
      this.sources.openSeededShare(message, session).catch((err) => {
        console.warn('[seed] could not open a seeded share', err)
        session.socket.destroy()
      })
      return
    }
    if (message.type === 'pro-status') {
      session.drive?.setPeerPro(message.pro)
      this.sendStatus('peer-pro', { peer: session.peerKey, pro: message.pro })
      return
    }
    if (message.type === 'recognition') {
      void this.recognition.handleRecognition(message, session.peerKey)
      return
    }
    if (message.type === 'pairing-info') {
      if (authed) void this.remember.handlePairingInfo(message, session)
      return
    }
    if (message.type === 'remember-vote') {
      if (authed) this.remember.handleRememberVote(message, session.peerKey)
      return
    }

    if (message.type === 'transfer-start' || message.type === 'transfer-ready') {
      if (this.role !== 'receiver') {
        console.warn(`TransferOrchestrator: dropping inbound ${message.type} in role=${this.role}`)
        return
      }
      if (!authed) {
        console.warn(`TransferOrchestrator: dropping ${message.type} from unauthenticated peer`)
        return
      }
      if (message.type === 'transfer-ready') {
        this.sources.addSender(message.transferId, session.peerKey)
      }
      this.emitIPC(
        message.type === 'transfer-ready' ? { ...message, peer: session.peerKey } : message
      )
      return
    }

    if (this.role !== 'sender') {
      console.warn(`TransferOrchestrator: dropping inbound ${message.type} in role=${this.role}`)
      return
    }

    if (message.type === 'download-request') {
      this.serve(message, session)
      return
    }
    if (!authed) return

    switch (message.type) {
      case 'download-progress':
        this.forwardPeerDownloadStatus('peer-download-progress', message, session)
        return
      case 'download-complete':
        this.forwardPeerDownloadStatus('peer-downloaded', message, session)
        return
      case 'download-failed':
        this.forwardPeerDownloadStatus('peer-download-failed', message, session)
        return
      default:
        return
    }
  }

  private serve(message: DownloadRequest, session: PeerSession): void {
    if (!this.auth.isAuthed(session.peerKey)) {
      if (!this.auth.isPending(session.peerKey)) {
        console.warn('TransferOrchestrator: refused download from unauthenticated peer')
        return
      }
      const queue = this.pendingServes.get(session.peerKey) ?? []

      if (queue.length >= MAX_FILES_PER_TRANSFER) return
      queue.push(message)

      this.pendingServes.set(session.peerKey, queue)

      return
    }
    this.forwardPeerDownloadStatus('peer-download-started', message, session)
    if (!session.drive) return
    session.drive
      .serve(message.fileId, message.fileName, this.sender.localPath(message.fileId))
      .catch((err) =>
        console.warn(
          'TransferOrchestrator: drive send stopped',
          message.fileName,
          err instanceof Error ? err.message : String(err)
        )
      )
  }

  private currentShare(): CurrentShare | null {
    const topic = this.currentTopic
    const ready = this.activeTransferReady
    if (this.role !== 'sender' || !ready || !topic) return null
    return { topic, transferId: ready.transferId, offers: ready.files }
  }

  private tellReceivers(topic: string, expiresAt: number): void {
    if (this.role !== 'sender' || this.currentTopic !== topic) return
    this.onlineCopyExpiresAt = expiresAt
    this.sendToAuthed({ type: 'online-copy', expiresAt })
  }

  canSeed(): Promise<boolean> {
    return Promise.resolve(seedingAvailable())
  }

  seedTransfer(input: SeedTransferInput): Promise<SeedTransferReply> {
    return this.seeds.start(input)
  }

  cancelSeed(topic: string): Promise<void> {
    return this.seeds.cancel(topic)
  }

  pauseSeed(topic: string): Promise<void> {
    this.seeds.pause(topic)
    return Promise.resolve()
  }

  resumeSeed(topic: string): Promise<SeedTransferReply> {
    return this.seeds.resume(topic)
  }

  removeSeed(input: RemoveSeedInput): Promise<RemoveSeedReply> {
    return this.seeds.remove(input)
  }

  heldSeeds(): Promise<HeldSeed[]> {
    return this.seeds.held()
  }

  seedPlanLimits(): Promise<PlanLimits | null> {
    return this.seeds.planLimits()
  }

  seedAccount(topics: string[]): Promise<SeedAccountReply> {
    return this.seeds.account(topics)
  }

  private reportToSender(fileId: string, message: PeerControlMessage): void {
    if (!this.sources.seederOf(fileId)) this.sendToAuthed(message)
  }

  private setRole(role: TransferRole | null): void {
    if (this.role === role) return
    this.role = role
    setRelayRole(role)
    this.emitIPC(createRoleEvent(role))
  }

  private forwardPeerDownloadStatus(
    state: PeerDownloadStatus,
    message: DownloadRequest | DownloadProgress | DownloadComplete | DownloadFailed,
    session: PeerSession
  ): void {
    this.sendStatus(state, createPeerDownloadStatusEvent(message, session))
  }

  private sendStatus(state: TransferStatus, extra: Partial<StatusEvent> = {}): void {
    this.emitIPC(createStatusEvent(state, extra))
  }

  private sendError(
    message: string,
    code: TransferErrorCode = TRANSFER_ERROR_CODES.transferFailed
  ): void {
    this.emitIPC(createErrorEvent(message, code))
  }

  private sendToAuthed(message: PeerControlMessage): void {
    for (const session of this.swarm.sessions) {
      if (this.auth.isAuthed(session.peerKey)) session.controlChannel.send(message)
    }
  }

  private forgetSources(): void {
    this.onlineCopyExpiresAt = 0
    this.sources.clear()
  }

  private resetPeerAuth(): void {
    this.auth.reset()
    this.pendingServes.clear()
  }

  private onDownloadStart(event: DownloadLifecycleEvent): void {
    this.sendStatus('downloading', createDownloadStartEvent(event))
    const seeder = this.sources.seederOf(event.fileId)
    if (seeder) {
      this.swarm.sendTo(seeder, { type: 'seeded-fetch', blobId: event.fileId })
      return
    }
    this.sendToAuthed(createDownloadRequestMessage(event))
  }

  private onDownloadProgress(event: DownloadLifecycleEvent): void {
    this.sendStatus('download-progress', createDownloadStatusEvent(event))
    this.reportToSender(event.fileId, createDownloadProgressMessage(event))
  }

  private onDownloadComplete(event: DownloadLifecycleEvent): void {
    this.sendStatus('downloaded', createDownloadStatusEvent(event))
    this.reportToSender(event.fileId, createDownloadCompleteMessage(event))
  }

  private onDownloadError(event: DownloadLifecycleEvent): void {
    const message = getDownloadFailureMessage(event)

    this.sendStatus('download-failed', {
      ...createDownloadStatusEvent(event),
      message
    })
    this.reportToSender(event.fileId, createDownloadFailedMessage({ ...event, message }))
    if (!event.resumable && !event.cancelled) {
      this.sendError(message, TRANSFER_ERROR_CODES.downloadFailed)
    }
  }

  private getDownloaderCallbacks(): DownloaderCallbacks {
    return {
      onFileStart: (event) => this.onDownloadStart(event),
      onFileProgress: (event) => this.onDownloadProgress(event),
      onFileComplete: (event) => this.onDownloadComplete(event),
      onFileError: (event) => this.onDownloadError(event)
    }
  }

  async host(): Promise<HostReply> {
    const topic = this.swarm.generateKey()
    this.currentTopic = topic
    return { topic }
  }

  async join(topic: string): Promise<JoinReply> {
    if (typeof topic !== 'string' || topic.length === 0) {
      throw new BadRequestError('Missing topic')
    }
    if (!isValidHexKey(topic)) {
      throw new BadRequestError('Invalid topic format', TRANSFER_ERROR_CODES.invalidTopic)
    }
    if (this.role === 'sender') {
      throw new BadRequestError('Cannot join a session while sharing files')
    }
    if (this.currentTopic === topic) {
      await this.swarm.join(topic)
      this.sendStatus('joined', { peers: this.deviceCount() })
      return { state: 'joined' }
    }
    if (this.currentTopic) {
      throw new BadRequestError('Already in a session. Disconnect first.')
    }

    this.setRole('receiver')
    this.sendStatus('joining')
    try {
      await this.swarm.join(topic)
    } catch (err) {
      this.setRole(null)
      this.sendStatus('disconnected')
      throw err
    }
    this.currentTopic = topic
    this.sendStatus('joined')
    return { state: 'joined' }
  }

  async shareFiles(requests: ShareFileRequest[]): Promise<ShareFilesReply> {
    if (!Array.isArray(requests) || requests.length === 0) {
      throw new BadRequestError('Missing items to share')
    }
    if (this.suspended) {
      throw new BadRequestError('Cannot share items while suspended')
    }

    if (this.role === 'receiver') {
      await this.disconnect()
    }

    await this.resetSender()

    try {
      const fileRequests = requests.filter((r) => r.kind !== 'text')
      const textRequests = requests.filter((r) => r.kind === 'text')

      const { files, totalBytes, errors } = await this.sender.scanFiles(fileRequests)
      for (const error of errors) this.sendError(error)

      if (files.length === 0 && textRequests.length === 0) {
        this.sendError('No valid items were selected to share.')
        return { acceptedFiles: 0 }
      }

      this.setRole('sender')

      const transferId = createTransferId()
      this.activeTransfer = {
        type: 'transfer-start',
        transferId,
        totalFiles: files.length + textRequests.length,
        totalBytes
      }
      this.activeTransferReady = null
      this.onlineCopyExpiresAt = 0
      this.sendToAuthed(this.activeTransfer)
      this.sendStatus('sharing', { transferId })

      const offers: TransferOffer[] = this.sender.buildOffers(files, transferId)

      for (const req of textRequests) {
        if (!req.content || req.content.trim() === '') continue
        const textOffer: TextOffer = {
          id: createTransferId(),
          transferId,
          kind: 'text',
          content: req.content
        }
        offers.push(textOffer)
      }

      this.activeTransferReady = { type: 'transfer-ready', transferId, files: offers }
      for (const session of this.swarm.sessions) this.offerTo(session)

      return { acceptedFiles: offers.length }
    } catch (err) {
      this.activeTransfer = null
      this.activeTransferReady = null
      this.setRole(null)
      throw err
    }
  }

  private releaseOffers(session: PeerSession): void {
    if (this.activeTransfer) session.controlChannel.send(this.activeTransfer)
    this.offerTo(session)
    if (this.hasOnlineCopy()) {
      session.controlChannel.send({ type: 'online-copy', expiresAt: this.onlineCopyExpiresAt })
    }

    const queued = this.pendingServes.get(session.peerKey)
    this.pendingServes.delete(session.peerKey)
    for (const request of queued ?? []) this.serve(request, session)
  }

  private offerTo(session: PeerSession): void {
    if (!this.auth.isAuthed(session.peerKey)) return
    if (this.activeTransferReady) session.controlChannel.send(this.activeTransferReady)
  }

  async downloadFiles(files: DownloadFileRequest[]): Promise<DownloadFilesReply> {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestError('Missing files to download')
    }
    if (this.suspended) {
      await this.resume()
    }

    const controller = new AbortController()
    this.inflight.add(controller)
    try {
      const results = await this.receiver.downloadFiles(
        files,
        this.getDownloaderCallbacks(),
        (file) => this.sources.driveFor(file),
        controller.signal
      )
      return { files: results }
    } finally {
      this.inflight.delete(controller)
    }
  }

  async pauseDownload(fileId: string): Promise<void> {
    if (typeof fileId !== 'string' || fileId.length === 0) {
      throw new BadRequestError('Missing fileId')
    }
    const active = this.receiver.activeDownloadIds()
    if (!this.receiver.pause(fileId)) {
      throw new BadRequestError(
        `pauseDownload: no active download for "${fileId}". Active: [${active.join(', ')}]`
      )
    }
  }

  abortInFlight(): void {
    this.discovery.cancelWaiters()
    for (const session of this.swarm.sessions) session.drive?.cancel()
    for (const controller of this.inflight) controller.abort()
  }

  private resetSender(): Promise<void> {
    return this.sender.reset((path) => this.seeds.keeps(path))
  }

  private async announceSessionEnd(): Promise<void> {
    const sessions = this.swarm.sessions
    if (sessions.length === 0) return
    for (const session of sessions) {
      try {
        session.controlChannel.send({ type: 'session-end' })
      } catch (err) {
        console.warn('TransferOrchestrator: session-end send failed', err)
      }
    }
    await new Promise((resolve) => setTimeout(resolve, SESSION_END_FLUSH_MS))
  }

  async disconnect(): Promise<DisconnectReply> {
    this.suspended = true
    await this.announceSessionEnd()
    this.abortInFlight()
    this.recognition.reset()
    this.remember.reset()
    try {
      this.activeTransfer = null
      this.activeTransferReady = null
      this.currentTopic = null
      this.forgetSources()
      this.resetPeerAuth()
      this.interruptedDownloads = []

      await this.swarm.endSession()
      await this.resetSender()
      await this.receiver.reset()

      this.setRole(null)
      this.sendStatus('disconnected')
      return { state: 'disconnected' }
    } finally {
      this.suspended = false
    }
  }

  async closePeers(): Promise<void> {
    await this.announceSessionEnd()
    this.abortInFlight()
    this.recognition.reset()
    this.remember.reset()
    this.currentTopic = null
    this.forgetSources()
    this.resetPeerAuth()
    this.interruptedDownloads = []
    await this.swarm.endSession()
    await this.receiver.discardPartials()
  }

  async setRelayConfig(input: SetRelayConfigInput): Promise<SetRelayConfigReply> {
    const wasPro = proToken() !== null
    configureRelay({
      enabled: input.enabled,
      proToken: input.proToken,
      customFallback: input.customRelayFallback
    })
    const pro = proToken() !== null
    if (pro !== wasPro) this.swarm.broadcast({ type: 'pro-status', pro })
    if (input.accountToken !== undefined) this.seeds.useAccount(input.accountToken)
    if (input.customRelay !== undefined) applyCustomRelay(input.customRelay)
    const { enabled, keyCount } = relayConfigSummary()
    return { enabled, keyCount }
  }

  testCustomRelay(): Promise<TestCustomRelayReply> {
    return testCustomRelayConnection()
  }

  checkNetwork(): Promise<NetworkCheckReply> {
    return runNetworkCheck(this.swarm.networkNode)
  }

  private enqueueLifecycle(op: () => Promise<void>): Promise<void> {
    const next = this.lifecycleQueue.then(op, op)
    this.lifecycleQueue = next.catch(() => {})
    return next
  }

  suspend(): Promise<void> {
    return this.enqueueLifecycle(async () => {
      if (this.suspended) return

      this.suspended = true
      this.interruptedDownloads = this.receiver.activeDownloadIds()
      this.abortInFlight()
      this.seeds.suspend()
      this.recognition.reset()
      this.remember.reset()

      await tryAsyncWithin('discovery.stop (suspend)', LIFECYCLE_TEARDOWN_TIMEOUT_MS, () =>
        this.discovery.stop()
      )
      await tryAsyncWithin('swarm.suspendTransport (suspend)', LIFECYCLE_TEARDOWN_TIMEOUT_MS, () =>
        this.swarm.suspendTransport()
      )
      this.sources.clearSeeders()
    })
  }

  resume(): Promise<void> {
    return this.enqueueLifecycle(async () => {
      if (!this.suspended) return

      this.suspended = false
      this.discovery.start()
      this.seeds.wake()

      const interrupted = this.interruptedDownloads
      this.interruptedDownloads = []
      for (const fileId of interrupted) {
        this.sendStatus('download-failed', { fileId, resumable: true, message: 'Interrupted' })
      }

      if (!this.currentTopic) return

      this.sendStatus('joined', { peers: this.deviceCount() })

      try {
        await this.swarm.join(this.currentTopic)
      } catch (err) {
        console.warn('TransferOrchestrator: swarm.join (resume) failed', err)
        this.sendError(err instanceof Error ? err.message : String(err))
      }
    })
  }

  async destroy(): Promise<void> {
    this.abortInFlight()
    this.recognition.reset()
    this.remember.reset()
    this.activeTransfer = null
    this.activeTransferReady = null
    this.currentTopic = null
    this.setRole(null)

    await tryAsync('seeds.close', () => this.seeds.close())
    await tryAsync('discovery.stop', () => this.discovery.stop())
    await tryAsync('swarm.endSession', () => this.swarm.endSession())
    await tryAsync('pairing.destroy', () => this.pairing.destroy())
    await tryAsync('swarm.destroy', () => this.swarm.destroy())
    await tryAsync('rememberedStore.close', () => this.rememberedStore.close())
    await tryAsync('sender.reset', () => this.resetSender())
    await tryAsync('receiver.destroy', () => this.receiver.destroy())
  }
}
