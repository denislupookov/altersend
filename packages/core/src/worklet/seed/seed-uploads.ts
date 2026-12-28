import crypto from 'hypercore-crypto'
import fs from 'bare-fs'
import b4a from 'b4a'
import type { TransferOffer } from '../transfer/control-channel'
import { newContentSalt } from '../transfer/crypto/content-key'
import type {
  HeldSeed,
  RemoveSeedInput,
  RemoveSeedReply,
  SeedAccountReply,
  SeedFailure,
  SeedTransferReply
} from '../rpc/protocol'
import { AbortError } from '../transfer/utils'
import { accountToken, seedingAvailable } from './config'
import {
  holdEndsAt,
  isHeldUpload,
  uploadSize,
  type HeldFile,
  type HeldUpload,
  type SeedSummary
} from './held-upload'
import { JsonFolder } from './json-folder'
import { PendingRemovals, type PendingRemoval } from './pending-removals'
import type { PlanLimits, SeedExpiryDays, SeedRemovalType } from './protocol'
import { discoveryHex, type SeedClient } from './seed-client'
import { SeedRejectedError } from './seed-rejected-error'
import { UploadRun } from './upload-run'

interface SharedFile {
  path: string
  isTemporary: boolean
}

export interface NewUpload {
  topic: string
  transferId: string
  offers: TransferOffer[]
  fileFor: (fileId: string) => SharedFile | null
  expiresInDays: SeedExpiryDays
  summary: SeedSummary
}

export interface SeedUploadsOptions {
  root: string
  client: SeedClient
  uploadToken: () => string | null
  isShared: (path: string) => boolean
  onProgress: (topic: string, sentBytes: number, totalBytes: number) => void
  onWaiting: (topic: string) => void
  retryDelaysMs?: readonly number[]
}

const UPLOAD_ID_BYTES = 16

async function heldFile(id: string, size: number, shared: SharedFile): Promise<HeldFile> {
  const stats = await fs.promises.stat(shared.path)
  return { id, size, ...shared, modifiedAt: stats.mtimeMs }
}

export class SeedUploads {
  private readonly folder: JsonFolder
  private readonly removals: PendingRemovals
  private readonly held = new Map<string, HeldUpload>()
  private readonly runs = new Map<string, { run: UploadRun; done: Promise<SeedTransferReply> }>()
  private readonly loaded: Promise<void>
  private readonly removing = new Map<string, Promise<unknown>>()
  private readonly starting = new Map<string, symbol>()
  private flushing: Promise<void> | null = null

  constructor(private readonly options: SeedUploadsOptions) {
    this.folder = new JsonFolder(`${options.root}/held`)
    this.removals = new PendingRemovals(new JsonFolder(`${options.root}/removals`))
    this.loaded = this.load()
  }

  private async load(): Promise<void> {
    await this.removals.load()
    for (const value of await this.folder.readAll()) {
      if (!isHeldUpload(value)) continue
      this.held.set(value.topic, value)
      if (holdEndsAt(value) <= Date.now()) await this.drop(value)
    }
  }

  async start(input: NewUpload): Promise<SeedTransferReply> {
    const { topic } = input
    const ticket = Symbol(topic)
    const isCancelled = () => this.starting.get(topic) !== ticket
    this.starting.set(topic, ticket)
    try {
      await this.loaded
      await this.stop(topic, 'cancelled')
      await this.removing.get(discoveryHex(topic))
      if (isCancelled()) return { ok: false, reason: 'cancelled' }
      await this.removals.forget(discoveryHex(topic))
      const upload = await this.newUpload(input)
      if (isCancelled()) return { ok: false, reason: 'cancelled' }
      if (!upload) return { ok: false, reason: 'failed' }
      this.held.set(topic, upload)
      await this.save(upload)
      if (!isCancelled()) return this.run(upload)
      await this.drop(upload)
      return { ok: false, reason: 'cancelled' }
    } finally {
      if (!isCancelled()) this.starting.delete(topic)
    }
  }

  private async newUpload(input: NewUpload): Promise<HeldUpload | null> {
    const files = await Promise.all(
      input.offers
        .filter((offer) => offer.kind === 'file')
        .map(({ id, size }) => {
          const shared = input.fileFor(id)
          return shared && heldFile(id, size, shared)
        })
    ).catch(() => null)
    if (!files || files.some((file) => file === null)) return null

    return {
      topic: input.topic,
      transferId: input.transferId,
      uploadId: b4a.toString(crypto.randomBytes(UPLOAD_ID_BYTES), 'hex'),
      salt: b4a.toString(newContentSalt(), 'hex'),
      expiresInDays: input.expiresInDays,
      offers: input.offers,
      files: files as HeldFile[],
      summary: input.summary,
      wasAccepted: false,
      sentBytes: 0,
      lastSentAt: Date.now()
    }
  }

  async resume(topic: string): Promise<SeedTransferReply> {
    await this.loaded
    const running = this.runs.get(topic)
    if (running) return running.done
    const upload = this.held.get(topic)
    if (!upload) return { ok: false, reason: 'failed' }
    return this.run(upload)
  }

  pause(topic: string | null): void {
    if (topic) this.runs.get(topic)?.run.stop('paused')
  }

  async cancel(topic: string): Promise<void> {
    this.starting.delete(topic)
    await this.loaded
    await this.stop(topic, 'cancelled')
    const upload = this.held.get(topic)
    if (!upload) return
    await this.drop(upload)
    if (upload.wasAccepted) await this.remove('seed-discard', discoveryHex(topic))
  }

  async delete(input: RemoveSeedInput): Promise<RemoveSeedReply> {
    if ('topic' in input) this.starting.delete(input.topic)
    await this.loaded
    if ('topic' in input) {
      await this.stop(input.topic, 'cancelled')
      const upload = this.held.get(input.topic)
      if (upload) await this.drop(upload)
    }
    const key = 'topic' in input ? discoveryHex(input.topic) : input.discoveryKey
    return this.remove('seed-delete', key)
  }

  async heldSeeds(): Promise<HeldSeed[]> {
    await this.loaded
    return [...this.held.values()].map((upload) => ({
      topic: upload.topic,
      expiresInDays: upload.expiresInDays,
      summary: upload.summary,
      bytesTransferred: upload.sentBytes,
      totalBytes: uploadSize(upload),
      holdEndsAt: holdEndsAt(upload),
      active: this.runs.has(upload.topic)
    }))
  }

  async account(topics: string[]): Promise<SeedAccountReply> {
    await this.loaded
    const token = accountToken()
    if (!token) return { ok: false, reason: 'not-pro' }
    const known = new Map(
      [...topics, ...this.held.keys()].map((topic) => [discoveryHex(topic), topic])
    )
    try {
      await this.flushRemovals()
      const reply = await this.options.client.list(token, new AbortController().signal)
      const mine = <T extends { discoveryKey: string }>(entries: T[]) =>
        entries
          .filter(({ discoveryKey }) => !this.removals.has(discoveryKey))
          .map((entry) => ({ ...entry, topic: known.get(entry.discoveryKey) ?? null }))
      const storedIds = new Set(reply.shares.map(({ uploadId }) => uploadId))
      return {
        ok: true,
        links: mine(reply.shares),
        uploads: mine(reply.uploads),
        finishedUploads: [...this.held.values()]
          .filter(({ topic, uploadId }) => storedIds.has(uploadId) && !this.runs.has(topic))
          .map(({ topic }) => topic),
        used: reply.used,
        limit: reply.limit
      }
    } catch (err) {
      return { ok: false, reason: this.failure(err) }
    }
  }

  async planLimits(): Promise<PlanLimits | null> {
    try {
      return await this.options.client.planLimits(new AbortController().signal)
    } catch (err) {
      this.failure(err)
      return null
    }
  }

  flushRemovals(): Promise<void> {
    this.flushing ??= this.sendRemovals().finally(() => {
      this.flushing = null
    })
    return this.flushing
  }

  keeps(path: string): boolean {
    return [...this.held.values()].some(({ files }) => files.some((file) => file.path === path))
  }

  suspend(): void {
    for (const { run } of this.runs.values()) run.suspend()
  }

  wake(): void {
    for (const { run } of this.runs.values()) run.wake()
  }

  async close(): Promise<void> {
    const running = [...this.runs.values()]
    for (const { run } of running) run.stop('paused')
    await Promise.all(running.map(({ done }) => done))
  }

  private async stop(topic: string, reason: 'cancelled' | 'paused'): Promise<void> {
    const running = this.runs.get(topic)
    running?.run.stop(reason)
    await running?.done
  }

  private run(upload: HeldUpload): Promise<SeedTransferReply> {
    const { topic } = upload
    const run = new UploadRun(upload, {
      client: this.options.client,
      token: this.options.uploadToken,
      save: (changed) => this.save(changed),
      onProgress: (sent, total) => this.options.onProgress(topic, sent, total),
      onWaiting: () => this.options.onWaiting(topic),
      retryDelaysMs: this.options.retryDelaysMs
    })
    const done = run.run().then(async (reply) => {
      this.runs.delete(topic)
      await this.settle(upload, reply)
      return reply
    })
    this.runs.set(topic, { run, done })
    return done
  }

  private async settle(upload: HeldUpload, reply: SeedTransferReply): Promise<void> {
    const canContinue =
      !reply.ok &&
      (reply.reason === 'paused' ||
        reply.reason === 'cancelled' ||
        (reply.reason === 'not-pro' && upload.wasAccepted))
    if (canContinue) return this.save(upload)
    await this.drop(upload)
    if (!reply.ok && upload.wasAccepted) {
      this.remove('seed-discard', discoveryHex(upload.topic)).catch((err: unknown) =>
        console.warn('[seed] stopped upload not dropped', err)
      )
    }
  }

  private save(upload: HeldUpload): Promise<void> {
    return this.folder.write(discoveryHex(upload.topic), upload)
  }

  private async drop(upload: HeldUpload): Promise<void> {
    if (this.held.get(upload.topic) !== upload) return
    this.held.delete(upload.topic)
    await this.folder.remove(discoveryHex(upload.topic))
    for (const { path, isTemporary } of upload.files) {
      if (!isTemporary || this.options.isShared(path) || this.keeps(path)) continue
      await fs.promises.unlink(path).catch((err: unknown) => {
        console.warn('[seed] temporary file not deleted', err)
      })
    }
  }

  private remove(type: SeedRemovalType, discoveryKey: string): Promise<RemoveSeedReply> {
    return this.whileRemoving(discoveryKey, this.requestRemoval(type, discoveryKey))
  }

  private whileRemoving<T>(discoveryKey: string, removal: Promise<T>): Promise<T> {
    const removing = removal.finally(() => {
      if (this.removing.get(discoveryKey) === removing) this.removing.delete(discoveryKey)
    })
    this.removing.set(discoveryKey, removing)
    return removing
  }

  private async requestRemoval(
    type: SeedRemovalType,
    discoveryKey: string
  ): Promise<RemoveSeedReply> {
    if (!seedingAvailable()) return { ok: false, reason: 'unavailable' }
    await this.removals.add({ type, discoveryKey })
    try {
      await this.sendRemoval({ type, discoveryKey })
      return { ok: true, pending: false }
    } catch (err) {
      if (!(err instanceof SeedRejectedError)) return { ok: true, pending: true }
      await this.removals.forget(discoveryKey)
      return { ok: false, reason: err.code }
    }
  }

  private async sendRemoval(removal: PendingRemoval): Promise<void> {
    await this.options.client.remove(
      { ...removal, token: accountToken() },
      new AbortController().signal
    )
    await this.removals.forget(removal.discoveryKey)
  }

  private async sendRemovals(): Promise<void> {
    await this.loaded
    if (!accountToken()) return
    for (const removal of this.removals.all()) {
      if (!this.removals.has(removal.discoveryKey)) continue
      if (!(await this.whileRemoving(removal.discoveryKey, this.retryRemoval(removal)))) return
    }
  }

  private async retryRemoval(removal: PendingRemoval): Promise<boolean> {
    try {
      await this.sendRemoval(removal)
    } catch (err) {
      if (!(err instanceof SeedRejectedError)) return false
      await this.removals.forget(removal.discoveryKey)
    }
    return true
  }

  private failure(err: unknown): SeedFailure {
    if (err instanceof AbortError) return 'cancelled'
    if (err instanceof SeedRejectedError) return err.code
    console.warn('[seed] failed', err)
    return 'failed'
  }
}
