import type { StatusEvent, TransferStatus } from '../rpc/events'
import {
  BadRequestError,
  type HeldSeed,
  type PlanLimits,
  type RemoveSeedInput,
  type RemoveSeedReply,
  type SeedAccountReply,
  type SeedTransferInput,
  type SeedTransferReply
} from '../rpc/protocol'
import { proToken } from '../relay/config'
import type { TransferOffer } from '../transfer/control-channel'
import type { TransferSender } from '../transfer/sender'
import { isValidHexKey } from '../transfer/utils'
import { seedingAvailable, setAccountToken } from './config'
import { SEED_EXPIRY_DAYS } from './protocol'
import { SeedClient } from './seed-client'
import { SeedUploads } from './seed-uploads'

export interface CurrentShare {
  topic: string
  transferId: string
  offers: TransferOffer[]
}

export interface SeedCoordinatorDeps {
  uploadsRoot: string
  sender: Pick<TransferSender, 'isSharing' | 'sharedFile'>
  currentShare: () => CurrentShare | null
  onOnlineCopyChanged: (topic: string, expiresAt: number) => void
  sendStatus: (state: TransferStatus, extra: Partial<StatusEvent>) => void
}

export class SeedCoordinator {
  private readonly deps: SeedCoordinatorDeps
  private readonly uploads: SeedUploads

  constructor(deps: SeedCoordinatorDeps) {
    this.deps = deps
    this.uploads = new SeedUploads({
      root: deps.uploadsRoot,
      client: new SeedClient(),
      uploadToken: proToken,
      isShared: (path) => deps.sender.isSharing(path),
      onProgress: (topic, bytesTransferred, totalBytes) =>
        deps.sendStatus('seed-progress', { topic, bytesTransferred, totalBytes }),
      onWaiting: (topic) => deps.sendStatus('seed-waiting', { topic })
    })
  }

  async start(input: SeedTransferInput): Promise<SeedTransferReply> {
    const share = this.deps.currentShare()
    if (!SEED_EXPIRY_DAYS.includes(input?.expiresInDays)) {
      throw new BadRequestError('Unsupported expiry')
    }
    if (!share) throw new BadRequestError('Nothing is being shared right now')
    if (!seedingAvailable()) return { ok: false, reason: 'unavailable' }

    const reply = await this.uploads.start({
      ...share,
      fileFor: (fileId) => this.deps.sender.sharedFile(fileId),
      expiresInDays: input.expiresInDays,
      summary: input.summary
    })
    if (reply.ok) this.deps.onOnlineCopyChanged(share.topic, reply.expiresAt)
    return reply
  }

  async resume(topic: string): Promise<SeedTransferReply> {
    if (!seedingAvailable()) return { ok: false, reason: 'unavailable' }
    const reply = await this.uploads.resume(topic)
    if (reply.ok) this.deps.onOnlineCopyChanged(topic, reply.expiresAt)
    return reply
  }

  pause(topic: string): void {
    this.uploads.pause(topic)
  }

  cancel(topic: string): Promise<void> {
    return this.uploads.cancel(topic)
  }

  async remove(input: RemoveSeedInput): Promise<RemoveSeedReply> {
    const key = 'topic' in input ? input.topic : input.discoveryKey
    if (!isValidHexKey(key)) throw new BadRequestError('Invalid link')
    const reply = await this.uploads.delete(input)
    if (reply.ok && 'topic' in input) this.deps.onOnlineCopyChanged(input.topic, 0)
    return reply
  }

  held(): Promise<HeldSeed[]> {
    return this.uploads.heldSeeds()
  }

  async planLimits(): Promise<PlanLimits | null> {
    return seedingAvailable() ? this.uploads.planLimits() : null
  }

  async account(topics: string[]): Promise<SeedAccountReply> {
    if (!seedingAvailable()) return { ok: false, reason: 'unavailable' }
    return this.uploads.account(topics.filter(isValidHexKey))
  }

  useAccount(token: string | null): void {
    setAccountToken(token)
    this.sendPendingRemovals()
  }

  keeps(path: string): boolean {
    return this.uploads.keeps(path)
  }

  suspend(): void {
    this.uploads.suspend()
  }

  wake(): void {
    this.uploads.wake()
    this.sendPendingRemovals()
  }

  close(): Promise<void> {
    return this.uploads.close()
  }

  private sendPendingRemovals(): void {
    if (!seedingAvailable()) return
    this.uploads
      .flushRemovals()
      .catch((err: unknown) => console.warn('[seed] pending deletes not sent', err))
  }
}
