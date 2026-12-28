import DHT from 'hyperdht'
import crypto from 'hypercore-crypto'
import b4a from 'b4a'
import { SenderSession, type ChunkReader, type DriveChannel } from '@altersend/drive'
import { contentKey } from '../transfer/crypto/content-key'
import { AbortError, onAbort, type AbortLike } from '../transfer/utils'
import { BytesReader } from './bytes-reader'
import { addServingKey, seederPublicKey } from './config'
import { ContentSource } from './content-source'
import type { HeldUpload } from './held-upload'
import { sealManifest } from './manifest'
import {
  MANIFEST_BLOB_ID,
  type PlanLimits,
  type SeedRemovalType,
  type SeedReplyType,
  type SeedShares
} from './protocol'
import { SeedLink, type SeedSocket } from './seed-link'

export interface SeedAttempt {
  token: string | null
  signal: AbortLike
  onAccepted: (receivedBytes: number) => void
  onProgress: (sentBytes: number) => void
}

export interface SeedRemovalInput {
  type: SeedRemovalType
  discoveryKey: string
  token: string | null
}

export interface SeedClientOptions {
  bootstrap?: unknown
}

interface SeedDht {
  connect(publicKey: Uint8Array): SeedSocket & { opened: Promise<unknown> }
  destroy(): Promise<void>
}

const CONNECT_TIMEOUT_MS = 30_000
const REPLY_TIMEOUT_MS = 30_000
const READ_TIMEOUT_MS = 10_000
const ACK_TIMEOUT_MS = 60_000
const STORE_TIMEOUT_MS = 120_000
const MAX_UNSENT_BYTES = 8 * 1024 * 1024
const SLOWEST_BYTES_PER_MS = 10
const DAY_MS = 24 * 60 * 60 * 1000

const REMOVAL_REPLIES: Record<SeedRemovalType, SeedReplyType> = {
  'seed-delete': 'seed-deleted',
  'seed-discard': 'seed-discarded'
}

function withSendTime(timeoutMs: number, bytes: number): number {
  return timeoutMs + bytes / SLOWEST_BYTES_PER_MS
}

export function discoveryHex(topicHex: string): string {
  return b4a.toString(crypto.discoveryKey(b4a.from(topicHex, 'hex')), 'hex')
}

export class SeedClient {
  constructor(private readonly options: SeedClientOptions = {}) {}

  upload(upload: HeldUpload, attempt: SeedAttempt): Promise<{ expiresAt: number }> {
    return this.withLink(attempt.signal, (link) => this.sendShare(link, upload, attempt))
  }

  remove(input: SeedRemovalInput, signal: AbortLike): Promise<void> {
    return this.withLink(signal, async (link) => {
      const removed = link.expect(REMOVAL_REPLIES[input.type], REPLY_TIMEOUT_MS)
      link.send(input)
      await removed
    })
  }

  list(token: string, signal: AbortLike): Promise<SeedShares> {
    return this.withLink(
      signal,
      (link) => {
        const shares = link.expect('seed-shares', READ_TIMEOUT_MS)
        link.send({ type: 'seed-list', token })
        return shares
      },
      READ_TIMEOUT_MS
    )
  }

  planLimits(signal: AbortLike): Promise<PlanLimits> {
    return this.withLink(
      signal,
      async (link) => {
        const plans = link.expect('seed-plans', READ_TIMEOUT_MS)
        link.send({ type: 'seed-plans' })
        return (await plans).limits
      },
      READ_TIMEOUT_MS
    )
  }

  private async sendShare(
    link: SeedLink,
    upload: HeldUpload,
    { token, onAccepted, onProgress }: SeedAttempt
  ): Promise<{ expiresAt: number }> {
    const { topic, files, expiresInDays } = upload
    const salt = b4a.from(upload.salt, 'hex')
    const sources = files.map((file) => new ContentSource(file, contentKey(topic, file.id, salt)))

    const accepted = link.expect('seed-accepted', REPLY_TIMEOUT_MS)
    link.send({
      type: 'seed-request',
      discoveryKey: discoveryHex(topic),
      token,
      uploadId: upload.uploadId,
      expiresInDays,
      blobs: files.map(({ id, size }) => ({ id, size }))
    })
    const { servingKey, finished, receivedBytes, expiresAt } = await accepted
    addServingKey(servingKey)
    onAccepted(receivedBytes)
    if (expiresAt) return { expiresAt }
    for (const source of sources) await source.verify()

    const finishedIds = new Set(finished)
    let sentBefore = files
      .filter(({ id }) => finishedIds.has(id))
      .reduce((total, { size }) => total + size, 0)
    for (const source of sources) {
      const { id, size } = source.file
      if (finishedIds.has(id)) continue
      await this.sendBlob(link.driveSession(id), id, source.open(), (sent) =>
        onProgress(sentBefore + sent)
      )
      sentBefore += size
    }

    const digests = new Map<string, Uint8Array>()
    for (const source of sources) {
      digests.set(source.file.id, await source.chunkDigests(() => link.throwIfFailed()))
      await source.verify()
    }
    const manifest = sealManifest(topic, {
      transferId: upload.transferId,
      salt,
      expiresAt: Date.now() + expiresInDays * DAY_MS,
      offers: upload.offers,
      digests
    })
    const stored = link.expect('seed-stored', withSendTime(STORE_TIMEOUT_MS, manifest.length))
    stored.catch((err: Error) => link.fail(err))
    link.send({ type: 'seed-manifest', size: manifest.length })
    await this.sendBlob(
      link.driveSession(MANIFEST_BLOB_ID),
      MANIFEST_BLOB_ID,
      new BytesReader(manifest)
    )
    return { expiresAt: (await stored).expiresAt }
  }

  private async sendBlob(
    channel: DriveChannel,
    id: string,
    reader: ChunkReader,
    onProgress?: (sentBytes: number) => void
  ): Promise<void> {
    try {
      const session = new SenderSession(reader, channel, {
        transferId: id,
        name: id,
        highWaterMark: MAX_UNSENT_BYTES,
        ackTimeoutMs: withSendTime(ACK_TIMEOUT_MS, MAX_UNSENT_BYTES),
        onProgress
      })
      await session.start()
    } finally {
      channel.close()
      await reader.close()
    }
  }

  private async withLink<T>(
    signal: AbortLike,
    run: (link: SeedLink) => Promise<T>,
    connectTimeoutMs = CONNECT_TIMEOUT_MS
  ): Promise<T> {
    const publicKey = seederPublicKey()
    if (!publicKey) throw new Error('No seeder is configured')
    if (signal.aborted) throw new AbortError()

    const { bootstrap } = this.options
    const dht = new DHT(bootstrap ? { bootstrap } : {}) as unknown as SeedDht
    const socket = dht.connect(publicKey)
    const link = new SeedLink(socket)
    const release = onAbort(signal, () => link.fail(new AbortError()))
    const timer = setTimeout(
      () => link.fail(new Error('Could not reach the seeder')),
      connectTimeoutMs
    )

    try {
      await socket.opened
      clearTimeout(timer)
      return await run(link)
    } catch (err) {
      throw link.error ?? err
    } finally {
      clearTimeout(timer)
      release()
      link.fail(new Error('Finished'))
      await dht.destroy()
    }
  }
}
