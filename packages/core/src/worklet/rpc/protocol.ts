import b4a from 'b4a'
import type { TransferOffer, PeerControlMessage } from '../transfer/control-channel'
import type { RememberedPeer } from '../peers/remembered-peer'
import type { DeviceSecretInit } from '../identity/device-identity-store'
import type {
  ErrorEvent,
  InviteReceivedEvent,
  InviteResponseReceivedEvent,
  PairingPeerConnectedEvent,
  ReadyEvent,
  RememberConfirmedEvent,
  RememberDeclinedEvent,
  RememberRequestedEvent,
  RoleEvent,
  StatusEvent,
  TransferErrorCode,
  TransferRole
} from './events'
import type { SeedSummary } from '../seed/held-upload'
import type {
  PlanLimits,
  SeedExpiryDays,
  SeedRejectCode,
  StoredShare,
  UnfinishedShare
} from '../seed/protocol'
import { API, API_BY_VALUE } from './commands'
import type { TransferMethod } from './commands'

export { API, API_BY_VALUE }
export type { TransferErrorCode, TransferRole, TransferMethod }
export type { DeviceSecretInit }

export interface DownloadFileRequest {
  transferId: string
  fileId: string
  path: string
  name?: string
  size?: number
  targetDir?: string
  targetPath?: string
  overwrite?: boolean
}

export interface HostReply {
  topic: string
}

export interface JoinReply {
  state: 'joined'
}

export interface ShareFileRequest {
  path: string
  name?: string
  relativePath?: string
  isTemporary?: boolean
  kind?: 'file' | 'text'
  content?: string
}

export interface ShareFilesReply {
  acceptedFiles: number
}

export interface DownloadFileResult {
  fileId?: string
  fileName: string
  ok: boolean
  savedTo?: string
  message?: string
}

export interface DownloadFilesReply {
  files: DownloadFileResult[]
}

export interface DisconnectReply {
  state: 'disconnected'
}

export interface RememberVoteInput {
  transferId: string
  peerKey: string
  vote: 'remember' | 'no'
  isMine: boolean
}

export interface RememberVoteReply {
  ok: true
}

export interface InviteDeviceInput {
  remoteDevicePubkey: string
  topic: string
  fileCount?: number
  textCount?: number
  totalSize?: number
}

export interface InviteDeviceReply {
  delivered: boolean
  notified?: boolean
}

export interface InviteResponseInput {
  remoteDevicePubkey: string
  topic: string
  response: 'declined'
}

export interface InviteResponseReply {
  delivered: boolean
}

export interface RenamePeerInput {
  remoteDevicePubkey: string
  displayName: string
}

export interface InitDeviceSecretReply {
  secretKey: string | null
}

export type CustomRelayInput =
  | { kind: 'relay'; keyHex: string; host: string }
  | { kind: 'org'; keyHex: string }

export interface SetRelayConfigInput {
  enabled: boolean
  proToken?: string | null
  accountToken?: string | null
  customRelay?: CustomRelayInput | null
  customRelayFallback?: boolean
}

export interface SetRelayConfigReply {
  enabled: boolean
  keyCount: number
}

export type { PlanLimits, SeedSummary }

export interface SeedTransferInput {
  expiresInDays: SeedExpiryDays
  summary: SeedSummary
}

export type SeedFailure = SeedRejectCode | 'unavailable' | 'cancelled' | 'paused'

export type SeedTransferReply = { ok: true; expiresAt: number } | { ok: false; reason: SeedFailure }

export type RemoveSeedInput = { topic: string } | { discoveryKey: string }

export type RemoveSeedReply = { ok: true; pending: boolean } | { ok: false; reason: SeedFailure }

export interface HeldSeed {
  topic: string
  expiresInDays: SeedExpiryDays
  summary: SeedSummary
  bytesTransferred: number
  totalBytes: number
  holdEndsAt: number
  active: boolean
}

export type AccountLink = StoredShare & { topic: string | null }

export type AccountUpload = UnfinishedShare & { topic: string | null }

export interface SeedAccount {
  links: AccountLink[]
  uploads: AccountUpload[]
  used: number
  limit: number
}

export type SeedAccountReply =
  | ({ ok: true; finishedUploads: string[] } & SeedAccount)
  | { ok: false; reason: SeedFailure }

export interface TestCustomRelayReply {
  ok: boolean
  ms?: number
}

export type NetworkStatus = 'direct' | 'limited' | 'offline'

export interface NetworkCheckReply {
  status: NetworkStatus
}

export interface PushRouteInfo {
  topic: string
  key: string
  deviceName: string
}

export interface RPCErrorPayload {
  code: 'BAD_REQUEST' | 'UNKNOWN_COMMAND' | 'INTERNAL_ERROR'
  message: string
  transferErrorCode?: TransferErrorCode
}

interface RPCSuccessPayload<T> {
  ok: true
  data: T
}

interface RPCErrorResponse {
  ok: false
  error: RPCErrorPayload
}

export type RPCResponse<T> = RPCSuccessPayload<T> | RPCErrorResponse

type WorkerReadyEvent = ReadyEvent
export type RendererTransferEvent =
  | StatusEvent
  | ErrorEvent
  | RoleEvent
  | RememberConfirmedEvent
  | RememberDeclinedEvent
  | RememberRequestedEvent
  | InviteReceivedEvent
  | InviteResponseReceivedEvent
  | PairingPeerConnectedEvent
  | PeerControlMessage
export type WorkerTransferEvent = WorkerReadyEvent | RendererTransferEvent
export type IncomingFileOffer = TransferOffer

export interface TransferRPC {
  host(): Promise<HostReply>
  join(topic: string): Promise<JoinReply>
  shareFiles(files: ShareFileRequest[]): Promise<ShareFilesReply>

  downloadFiles(files: DownloadFileRequest[]): Promise<DownloadFilesReply>
  pauseDownload(fileId: string): Promise<void>
  disconnect(): Promise<DisconnectReply>
  closePeers(): Promise<void>
  rememberVote(input: RememberVoteInput): Promise<RememberVoteReply>
  peersList(): Promise<RememberedPeer[]>
  inviteDevice(input: InviteDeviceInput): Promise<InviteDeviceReply>
  respondToInvite(input: InviteResponseInput): Promise<InviteResponseReply>
  forgetPeer(pubkey: string): Promise<void>
  renamePeer(input: RenamePeerInput): Promise<RememberedPeer | null>
  initDeviceSecret(init: DeviceSecretInit): Promise<InitDeviceSecretReply>
  hostPairing(): Promise<HostReply>
  joinPairing(topic: string): Promise<JoinReply>
  setRelayConfig(input: SetRelayConfigInput): Promise<SetRelayConfigReply>
  testCustomRelay(): Promise<TestCustomRelayReply>
  checkNetwork(): Promise<NetworkCheckReply>
  pushRoutes(): Promise<PushRouteInfo[]>
  openPushInvite(payload: string): Promise<boolean>
  seedTransfer(input: SeedTransferInput): Promise<SeedTransferReply>
  cancelSeed(topic: string): Promise<void>
  removeSeed(input: RemoveSeedInput): Promise<RemoveSeedReply>
  canSeed(): Promise<boolean>
  pauseSeed(topic: string): Promise<void>
  resumeSeed(topic: string): Promise<SeedTransferReply>
  heldSeeds(): Promise<HeldSeed[]>
  seedAccount(topics: string[]): Promise<SeedAccountReply>
  seedPlanLimits(): Promise<PlanLimits | null>
}

export class BadRequestError extends Error {
  transferErrorCode?: TransferErrorCode

  constructor(message: string, transferErrorCode?: TransferErrorCode) {
    super(message)
    this.name = 'BadRequestError'
    this.transferErrorCode = transferErrorCode
  }
}

export function encodeRPCPayload(value: unknown): string {
  return JSON.stringify(value ?? null)
}

export function decodeRPCPayload<T>(data: Uint8Array | ArrayBuffer | string | null): T | null {
  if (!data) return null

  let source: string
  if (typeof data === 'string') {
    source = data
  } else {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
    if (bytes.byteLength === 0) return null
    source = b4a.toString(bytes, 'utf8')
  }
  if (source.length === 0) return null

  try {
    return JSON.parse(source) as T
  } catch (err) {
    console.warn('decodeRPCPayload: malformed JSON payload', err)
    return null
  }
}

export function encodeRPCSuccess<T>(value: T): string {
  return encodeRPCPayload({
    ok: true,
    data: value
  })
}

export function encodeRPCError(
  message: string,
  code: RPCErrorPayload['code'] = 'INTERNAL_ERROR',
  transferErrorCode?: TransferErrorCode
): string {
  return encodeRPCPayload({
    ok: false,
    error: {
      code,
      message,
      ...(transferErrorCode ? { transferErrorCode } : {})
    }
  })
}
