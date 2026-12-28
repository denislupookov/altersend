import { AbortError } from '../transfer/utils'
import type { SeedFailure, SeedTransferReply } from '../rpc/protocol'
import { holdEndsAt, uploadSize, type HeldUpload } from './held-upload'
import type { SeedClient } from './seed-client'
import { SeedRejectedError } from './seed-rejected-error'
import { SourceChangedError } from './source-changed-error'

export type StopReason = 'cancelled' | 'paused'

export interface UploadRunOptions {
  client: Pick<SeedClient, 'upload'>
  token: () => string | null
  save: (upload: HeldUpload) => Promise<void>
  onProgress: (sentBytes: number, totalBytes: number) => void
  onWaiting: () => void
  retryDelaysMs?: readonly number[]
}

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000, 60_000] as const
const SAVE_EVERY_MS = 3_000
const MAX_SERVER_FAILURES = 3

export class UploadRun {
  private attempt: AbortController | null = null
  private stopped: StopReason | null = null
  private suspended = false
  private wakeUp: (() => void) | null = null
  private failures = 0
  private furthest = 0
  private savedAt = 0

  constructor(
    readonly upload: HeldUpload,
    private readonly options: UploadRunOptions
  ) {}

  async run(): Promise<SeedTransferReply> {
    for (;;) {
      await this.untilAwake()
      const stoppedEarly = this.stopReply()
      if (stoppedEarly) return stoppedEarly
      try {
        return { ok: true, expiresAt: await this.send() }
      } catch (err) {
        const stopped = this.stopReply()
        if (stopped) return stopped
        if (err instanceof AbortError) continue
        const reason = this.finalReason(err)
        if (reason) return { ok: false, reason }
      }
      this.failures++
      this.options.onWaiting()
      await this.waitToRetry()
    }
  }

  stop(reason: StopReason): void {
    this.stopped = reason
    this.attempt?.abort()
    this.wake()
  }

  suspend(): void {
    this.suspended = true
    this.attempt?.abort()
  }

  wake(): void {
    this.suspended = false
    this.failures = 0
    this.wakeUp?.()
  }

  private async send(): Promise<number> {
    const { upload } = this
    const attempt = new AbortController()
    this.attempt = attempt
    let floor = 0

    try {
      const { expiresAt } = await this.options.client.upload(upload, {
        token: this.options.token(),
        signal: attempt.signal,
        onAccepted: (receivedBytes) => {
          floor = receivedBytes > 0 ? upload.sentBytes : 0
          upload.wasAccepted = true
          this.savedAt = 0
          this.report(Math.max(floor, receivedBytes))
        },
        onProgress: (sentBytes) => {
          if (sentBytes > this.furthest) {
            this.furthest = sentBytes
            this.failures = 0
          }
          this.report(Math.max(floor, sentBytes))
        }
      })
      return expiresAt
    } finally {
      this.attempt = null
    }
  }

  private report(sentBytes: number): void {
    const { upload } = this
    const now = Date.now()
    upload.sentBytes = sentBytes
    upload.lastSentAt = now
    if (this.stopped) return
    this.options.onProgress(sentBytes, uploadSize(upload))
    if (now - this.savedAt < SAVE_EVERY_MS) return
    this.savedAt = now
    this.options
      .save(upload)
      .catch((err: unknown) => console.warn('[seed] upload progress not saved', err))
  }

  private finalReason(err: unknown): SeedFailure | null {
    if (err instanceof SourceChangedError) return 'failed'
    if (err instanceof SeedRejectedError) return this.rejectionReason(err)
    if (!this.upload.wasAccepted || Date.now() >= holdEndsAt(this.upload)) {
      console.warn('[seed] upload failed', err)
      return 'failed'
    }
    return null
  }

  private rejectionReason({ code }: SeedRejectedError): SeedFailure | null {
    if (code !== 'failed') return code === 'invalid' ? 'failed' : code
    if (!this.upload.wasAccepted) return 'failed'
    return this.failures < MAX_SERVER_FAILURES ? null : 'paused'
  }

  private stopReply(): SeedTransferReply | null {
    return this.stopped && { ok: false, reason: this.stopped }
  }

  private async untilAwake(): Promise<void> {
    while (this.suspended) {
      await new Promise<void>((resolve) => {
        this.wakeUp = resolve
      })
    }
  }

  private waitToRetry(): Promise<void> {
    const delays = this.options.retryDelaysMs ?? RETRY_DELAYS_MS
    const delay = delays[Math.min(this.failures, delays.length) - 1]
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, delay)
      this.wakeUp = () => {
        clearTimeout(timer)
        resolve()
      }
    })
  }
}
