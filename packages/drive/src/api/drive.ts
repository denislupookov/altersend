import nodePath from '#path'
import type { ChunkDigest, DriveChannel } from '../engine/types'
import type { Bitmap } from '../engine/bitmap'
import type { AbortLike } from '../engine/types'
import { SenderSession } from '../engine/sender'
import { ReceiverSession, type VerifyResult } from '../engine/receiver'
import { IntegrityError } from '../engine/errors'
import { DiskReader } from '../adapters/disk-reader'
import { DiskWriter } from '../adapters/disk-writer'
import { ExistingFileWriter } from '../adapters/existing-file-writer'
import { ResumeJournal } from '../adapters/resume-journal'

const { basename, join } = nodePath

function onAbort(signal: AbortLike | undefined, cancel: () => void): () => void {
  if (!signal) return () => {}
  if (signal.aborted) {
    cancel()
    return () => {}
  }
  signal.addEventListener('abort', cancel)
  return () => signal.removeEventListener('abort', cancel)
}

export interface SendFileOptions {
  transferId?: string
  name?: string
  signal?: AbortLike
  notifyPeerOnCancel?: boolean
  highWaterMark?: number
  digest?: ChunkDigest
  onProgress?: (sentBytes: number, totalBytes: number) => void
}

export async function sendFile(
  path: string,
  channel: DriveChannel,
  opts: SendFileOptions = {}
): Promise<string> {
  const reader = new DiskReader(path)
  const sender = new SenderSession(reader, channel, {
    transferId: opts.transferId ?? String(Math.random()),
    name: opts.name ?? basename(path),
    highWaterMark: opts.highWaterMark,
    digest: opts.digest,
    onProgress: opts.onProgress
  })
  const release = onAbort(opts.signal, () =>
    sender.cancel('Transfer cancelled', { notifyPeer: opts.notifyPeerOnCancel !== false })
  )
  try {
    return await sender.start()
  } finally {
    release()
    await reader.close()
  }
}

export interface ReceiveFileOptions {
  transferId?: string
  expectedSize?: number
  signal?: AbortLike
  resumeBits?: Uint8Array
  overwrite?: boolean
  persistResume?: boolean | { intervalMs?: number }
  /** Required when `resumeBits` came from another session: such state is a claim, not proof. */
  verifyResume?: { digest: ChunkDigest }
  onVerified?: (result: VerifyResult) => void
  onProgress?: (receivedBytes: number, totalBytes: number) => void
  onChunkWritten?: (bitmap: Bitmap) => void
}

export async function receiveFile(
  targetPath: string,
  channel: DriveChannel,
  opts: ReceiveFileOptions = {}
): Promise<string> {
  const writer = new DiskWriter(targetPath, { overwrite: opts.overwrite })
  const journal = opts.persistResume
    ? new ResumeJournal(targetPath, {
        overwrite: opts.overwrite,
        intervalMs:
          typeof opts.persistResume === 'object' ? opts.persistResume.intervalMs : undefined,
        sync: () => writer.sync()
      })
    : null
  const receiver: ReceiverSession = new ReceiverSession(writer, channel, {
    transferId: opts.transferId,
    expectedSize: opts.expectedSize,
    resumeBits: opts.resumeBits,
    verify: opts.verifyResume && opts.resumeBits ? { digest: opts.verifyResume.digest } : undefined,
    onVerified: opts.onVerified,
    onProgress: opts.onProgress,
    onChunkWritten: (bitmap) => {
      if (journal) {
        const { size, chunkSize } = receiver.geometry
        journal.record(bitmap, size, chunkSize)
      }
      opts.onChunkWritten?.(bitmap)
    }
  })
  const release = onAbort(opts.signal, () => {
    receiver.cancel()
  })
  try {
    const savedTo = await receiver.receive()
    await journal?.discard()
    return savedTo
  } catch (err) {
    if (err instanceof IntegrityError) await journal?.discard()
    else await journal?.flush()
    throw err
  } finally {
    release()
  }
}

export interface VerifyExistingFileOptions {
  transferId?: string
  expectedSize?: number
  digest: ChunkDigest
  signal?: AbortLike
}

/** Never writes to `path`; rejects with VerifyMismatchError unless every chunk matches. */
export function verifyExistingFile(
  path: string,
  channel: DriveChannel,
  opts: VerifyExistingFileOptions
): Promise<string> {
  const receiver = new ReceiverSession(new ExistingFileWriter(path), channel, {
    transferId: opts.transferId,
    expectedSize: opts.expectedSize,
    verify: { digest: opts.digest, claimed: 'all' }
  })
  const release = onAbort(opts.signal, () => receiver.cancel())
  return receiver.receive().finally(release)
}

export class Drive {
  private readonly receiveDir: string

  constructor(receiveDir: string) {
    this.receiveDir = receiveDir
  }

  send(filePath: string, channel: DriveChannel, opts: SendFileOptions = {}): Promise<string> {
    return sendFile(filePath, channel, opts)
  }

  receive(name: string, channel: DriveChannel, opts: ReceiveFileOptions = {}): Promise<string> {
    return receiveFile(join(this.receiveDir, name), channel, opts)
  }
}
