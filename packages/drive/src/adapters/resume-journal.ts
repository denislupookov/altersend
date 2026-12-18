import fs from '#fs'
import { chunkCount, selectChunkSize } from '../engine/chunker'
import type { Bitmap } from '../engine/bitmap'
import { toHex } from '../engine/verify'

// Records which chunks of `<target>.part` were written, so a download survives a crash or reboot.
// It is a claim, not proof: the sender, the file or the `.part` may change before it is read back,
// so callers verify it against the sender's digests before trusting it.

const STATE_VERSION = 1
const DEFAULT_SAVE_INTERVAL_MS = 2_000

interface StoredResumeState {
  version: number
  size: number
  chunkSize: number
  overwrite: boolean
  bits: string
}

export interface LoadedResumeState {
  bits: Uint8Array
  overwrite: boolean
  chunks: number
}

export function resumeStatePath(targetPath: string): string {
  return `${targetPath}.part.resume`
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/.test(hex)) return null
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

function popcount(bits: Uint8Array, total: number): number {
  let n = 0
  for (let i = 0; i < total; i++) if (bits[i >> 3] & (1 << (i & 7))) n++
  return n
}

export async function loadResumeState(
  targetPath: string,
  size: number
): Promise<LoadedResumeState | null> {
  let stored: StoredResumeState
  try {
    const raw = await fs.readFile(resumeStatePath(targetPath), 'utf8')
    stored = JSON.parse(String(raw)) as StoredResumeState
  } catch {
    return null
  }
  if (!stored || stored.version !== STATE_VERSION) return null
  if (stored.size !== size || stored.chunkSize !== selectChunkSize(size)) return null
  if (typeof stored.bits !== 'string') return null

  const total = chunkCount(size, stored.chunkSize)
  const bits = fromHex(stored.bits)
  if (!bits || bits.length !== Math.ceil(total / 8)) return null

  try {
    const part = await fs.stat(`${targetPath}.part`)
    if (part.size !== size) return null
  } catch {
    return null
  }

  const chunks = popcount(bits, total)
  if (chunks === 0) return null
  return { bits, overwrite: stored.overwrite === true, chunks }
}

export interface ResumeJournalOptions {
  overwrite?: boolean
  intervalMs?: number
  /** Flushes the `.part` before every save, so the state never runs ahead of the disk. */
  sync?: () => Promise<void>
}

export class ResumeJournal {
  private readonly path: string
  private readonly opts: ResumeJournalOptions
  private latest: StoredResumeState | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private writing: Promise<void> = Promise.resolve()
  /** No more records are accepted. */
  private closed = false
  /** Pending and queued writes are dropped. */
  private discarded = false

  constructor(targetPath: string, opts: ResumeJournalOptions = {}) {
    this.path = resumeStatePath(targetPath)
    this.opts = opts
  }

  record(bitmap: Bitmap, size: number, chunkSize: number): void {
    if (this.closed) return
    this.latest = {
      version: STATE_VERSION,
      size,
      chunkSize,
      overwrite: this.opts.overwrite === true,
      bits: toHex(bitmap.serialize())
    }
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      void this.save()
    }, this.opts.intervalMs ?? DEFAULT_SAVE_INTERVAL_MS)
    ;(this.timer as { unref?: () => void }).unref?.()
  }

  async flush(): Promise<void> {
    this.closed = true
    this.stopTimer()
    await this.save()
  }

  async discard(): Promise<void> {
    this.closed = true
    this.discarded = true
    this.stopTimer()
    this.latest = null
    await this.writing
    try {
      await fs.unlink(this.path)
    } catch {}
  }

  private stopTimer(): void {
    if (!this.timer) return
    clearTimeout(this.timer)
    this.timer = null
  }

  private save(): Promise<void> {
    const state = this.latest
    if (this.discarded || !state) return this.writing
    this.latest = null
    this.writing = this.writing.then(async () => {
      if (this.discarded) return
      try {
        await this.opts.sync?.()
        const tmp = `${this.path}.tmp`
        await fs.writeFile(tmp, JSON.stringify(state))
        if (this.discarded) {
          await fs.unlink(tmp).catch(() => {})
          return
        }
        await fs.rename(tmp, this.path)
      } catch (err) {
        console.warn('ResumeJournal: failed to save resume state', this.path, err)
      }
    })
    return this.writing
  }
}
