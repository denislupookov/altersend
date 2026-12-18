import {
  receiveFile,
  verifyExistingFile,
  discardPartial,
  firstFreePath,
  loadResumeState,
  type Bitmap,
  type DriveChannel
} from '@altersend/drive'
import {
  type AbortLike,
  getDirname,
  getFileName,
  isPathSafe,
  isSafeRelativePath,
  joinFilePath,
  onAbort,
  toRelativePath,
  withDisplayName
} from './utils'
import { fileExists, fileSize } from './fs-utils'
import { PEER_DISCONNECTED_REASON, chunkDigest } from './drive'
import { PeerLostError } from './peer-lost-error'
import type { DownloadFileRequest, DownloadFileResult } from '../rpc/protocol'
import {
  DownloadReporter,
  type DownloaderCallbacks,
  type DownloadFileOutcome
} from './download-events'

interface PartialDownload {
  finalPath: string
  bitmap?: Bitmap
  resumeBits?: Uint8Array
  /** False for a claim loaded from disk until the sender has vouched for its chunks. */
  verified: boolean
  received: number
  overwrite?: boolean
}

type DriveFor = (file: DownloadFileRequest) => Promise<DriveChannel>

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

export class TransferReceiver {
  private readonly partials = new Map<string, PartialDownload>()
  private readonly active = new Map<string, AbortController>()
  private readonly queued = new Set<string>()
  private readonly paused = new Set<string>()

  async downloadFiles(
    files: DownloadFileRequest[],
    callbacks: DownloaderCallbacks,
    driveFor: DriveFor,
    signal?: AbortLike
  ): Promise<DownloadFileResult[]> {
    const results: DownloadFileResult[] = []
    for (const file of files) {
      this.paused.delete(file.fileId)
      this.queued.add(file.fileId)
    }

    for (const file of files) {
      this.queued.delete(file.fileId)
      const resolvedName = file.name ?? getFileName(file.path)
      const record = (outcome: DownloadFileOutcome) =>
        results.push({ fileId: file.fileId, fileName: resolvedName, ...outcome })
      const fail = (targetPath: string, message: string) =>
        record(
          new DownloadReporter({
            file,
            callbacks,
            targetPath,
            totalBytes: file.size ?? 0
          }).failed(message)
        )

      if (signal?.aborted || this.paused.has(file.fileId)) {
        this.paused.delete(file.fileId)
        results.push({
          fileId: file.fileId,
          fileName: resolvedName,
          ok: false,
          message: 'Cancelled'
        })
        continue
      }

      const relativeTarget = toRelativePath(file.path)
      if (!isSafeRelativePath(relativeTarget)) {
        fail(file.targetPath ?? file.targetDir ?? '', 'Rejected unsafe file path from sender')
        continue
      }

      const candidatePath = file.targetPath ?? file.targetDir
      if (!isPathSafe(candidatePath)) {
        fail(candidatePath ?? '', 'Rejected unsafe target path from renderer')
        continue
      }

      const relativeSaveTarget = withDisplayName(relativeTarget, file.name)
      const targetPath = file.targetPath ?? joinFilePath(file.targetDir!, relativeSaveTarget)

      if (this.active.has(file.fileId)) {
        fail(targetPath, 'Already downloading this file')
        continue
      }

      const perFile = new AbortController()
      this.active.set(file.fileId, perFile)
      const releaseOuter = onAbort(signal, () => perFile.abort())

      try {
        const adopted = await this.adoptIdenticalFile(
          file,
          targetPath,
          callbacks,
          driveFor,
          perFile.signal
        )
        if (adopted) {
          record(adopted)
        } else {
          const channel = await driveFor(file)
          record(await this.downloadViaDrive(file, targetPath, callbacks, channel, perFile.signal))
        }
      } catch (error) {
        const cancelled = isAbort(error)

        record(
          new DownloadReporter({
            file,
            callbacks,
            targetPath,
            totalBytes: file.size ?? 0
          }).failed(cancelled ? 'Cancelled' : toMessage(error), {
            cancelled,
            resumable: error instanceof PeerLostError
          })
        )
      } finally {
        releaseOuter()
        this.active.delete(file.fileId)
      }
    }

    for (const file of files) this.queued.delete(file.fileId)
    return results
  }

  // Also runs for `overwrite`: replacing a file with identical bytes is a no-op.
  private async adoptIdenticalFile(
    file: DownloadFileRequest,
    targetPath: string,
    callbacks: DownloaderCallbacks,
    driveFor: DriveFor,
    signal: AbortLike
  ): Promise<DownloadFileOutcome | null> {
    if (typeof file.size !== 'number') return null
    if (this.partials.has(file.fileId)) return null
    if ((await fileSize(targetPath)) !== file.size) return null

    const channel = await driveFor(file)
    const events = new DownloadReporter({
      file,
      callbacks,
      targetPath,
      totalBytes: file.size,
      pausable: true
    })
    const pending = verifyExistingFile(targetPath, channel, {
      transferId: file.fileId,
      expectedSize: file.size,
      digest: chunkDigest,
      signal
    })
    events.started()
    try {
      const savedTo = await pending
      await discardPartial(targetPath)
      events.completed(savedTo)
      return { ok: true, savedTo }
    } catch (err) {
      if (signal.aborted) {
        return events.failed('Cancelled', { cancelled: this.paused.delete(file.fileId) })
      }
      if (err instanceof Error && err.name === 'VerifyMismatchError') return null
      if (err instanceof Error && err.name === 'IntegrityError') return null
      return events.failed(toMessage(err), {
        resumable: toMessage(err) === PEER_DISCONNECTED_REASON
      })
    } finally {
      channel.close()
    }
  }

  private async downloadViaDrive(
    file: DownloadFileRequest,
    targetPath: string,
    callbacks: DownloaderCallbacks,
    channel: DriveChannel,
    signal?: AbortLike
  ): Promise<DownloadFileOutcome> {
    try {
      const partial =
        (await this.findResumablePartial(file.fileId, targetPath)) ??
        (await this.loadDiskPartial(file, targetPath))
      const overwrite = partial ? partial.overwrite === true : file.overwrite === true
      const finalPath =
        partial?.finalPath ?? (overwrite ? targetPath : await this.availableTargetPath(targetPath))
      const events = new DownloadReporter({
        file,
        callbacks,
        targetPath: finalPath,
        totalBytes: file.size ?? 0,
        pausable: true
      })
      const progress: PartialDownload = {
        finalPath,
        bitmap: partial?.bitmap,
        resumeBits: partial?.resumeBits,
        verified: partial?.verified ?? true,
        received: partial?.received ?? 0,
        overwrite
      }
      this.partials.set(file.fileId, progress)

      if (!partial) await discardPartial(finalPath)

      const pending = receiveFile(finalPath, channel, {
        transferId: file.fileId,
        expectedSize: file.size,
        signal,
        overwrite,
        resumeBits: partial?.bitmap?.serialize() ?? partial?.resumeBits,
        verifyResume: partial && !partial.verified ? { digest: chunkDigest } : undefined,
        persistResume: true,
        onVerified: () => {
          progress.verified = true
        },
        onProgress: (bytesTransferred) => events.progressed(bytesTransferred),
        onChunkWritten: (bitmap) => {
          progress.bitmap = bitmap
          progress.resumeBits = undefined
          progress.received = bitmap.count()
        }
      })

      events.started()
      try {
        const savedTo = await pending
        this.partials.delete(file.fileId)
        events.completed(savedTo)
        return { ok: true, savedTo }
      } catch (err) {
        const corrupt = err instanceof Error && err.name === 'IntegrityError'
        if (corrupt) await this.discardPartials([file.fileId])
        const peerLost = toMessage(err) === PEER_DISCONNECTED_REASON
        const hasProgress = (this.partials.get(file.fileId)?.received ?? 0) > 0
        return events.failed(toMessage(err), {
          resumable: !corrupt && (hasProgress || peerLost),
          cancelled: this.paused.delete(file.fileId)
        })
      }
    } finally {
      channel.close()
    }
  }

  private async findResumablePartial(
    fileId: string,
    targetPath: string
  ): Promise<PartialDownload | null> {
    const partial = this.partials.get(fileId)
    if (!partial) return null
    const stale =
      partial.received === 0 ||
      getDirname(partial.finalPath) !== getDirname(targetPath) ||
      !(await fileExists(`${partial.finalPath}.part`))
    if (stale) {
      await this.discardPartials([fileId])
      return null
    }
    return partial
  }

  private async loadDiskPartial(
    file: DownloadFileRequest,
    targetPath: string
  ): Promise<PartialDownload | null> {
    if (typeof file.size !== 'number' || this.isTargetInUse(targetPath)) return null
    const state = await loadResumeState(targetPath, file.size)
    if (!state) return null
    return {
      finalPath: targetPath,
      resumeBits: state.bits,
      verified: false,
      received: state.chunks,
      // Only today's choice may decide whether finalize replaces an existing file.
      overwrite: file.overwrite === true
    }
  }

  activeDownloadIds(): string[] {
    return Array.from(this.active.keys())
  }

  pause(fileId: string): boolean {
    const controller = this.active.get(fileId)
    if (controller) {
      this.paused.add(fileId)
      controller.abort()
      return true
    }
    if (!this.queued.has(fileId)) return false
    this.paused.add(fileId)
    return true
  }

  async discardPartials(fileIds?: string[]): Promise<void> {
    const ids = fileIds ?? Array.from(this.partials.keys())
    for (const id of ids) {
      const partial = this.partials.get(id)
      if (!partial) continue
      this.partials.delete(id)
      await discardPartial(partial.finalPath)
    }
  }

  // Empty `.part` files are preallocated to full size, so only those are dropped.
  async release(): Promise<void> {
    this.queued.clear()
    this.paused.clear()
    const empty: string[] = []
    for (const [id, partial] of this.partials) if (partial.received === 0) empty.push(id)
    await this.discardPartials(empty)
    this.partials.clear()
  }

  async reset(): Promise<void> {
    this.queued.clear()
    this.paused.clear()
    await this.discardPartials()
  }

  async destroy(): Promise<void> {
    await this.release()
  }

  private isTargetInUse(targetPath: string): boolean {
    for (const partial of this.partials.values()) {
      if (partial.finalPath === targetPath) return true
    }
    return false
  }

  private availableTargetPath(targetPath: string): Promise<string> {
    return firstFreePath(targetPath, (candidate) => !this.isTargetInUse(candidate))
  }
}
