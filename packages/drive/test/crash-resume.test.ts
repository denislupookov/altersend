import { describe, it, expect, afterEach } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, readFile, rm, stat, open } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { receiveFile, sendFile, verifyExistingFile } from '../src/api/drive'
import { loadResumeState, resumeStatePath } from '../src/adapters/resume-journal'
import { discardPartial } from '../src/adapters/disk-writer'
import { selectChunkSize, chunkCount } from '../src/engine/chunker'
import { VerifyMismatchError, IntegrityError } from '../src/engine/errors'
import type { ChunkHeader, ControlMessage, DriveChannel } from '../src/engine/types'
import { createChannelPair } from './support'

const sha256 = (data: Uint8Array) => new Uint8Array(createHash('sha256').update(data).digest())

let dir = ''

afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true })
  dir = ''
})

function pattern(size: number, seed = 0): Uint8Array {
  const out = new Uint8Array(size)
  for (let i = 0; i < out.length; i++) out[i] = (i * 31 + 11 + seed) & 0xff
  return out
}

async function setup(size: number) {
  dir = await mkdtemp(join(tmpdir(), 'drive-crash-'))
  const src = join(dir, 'in.bin')
  const dst = join(dir, 'out.bin')
  const input = pattern(size)
  await writeFile(src, input)
  return { src, dst, input }
}

/** Records what the receiver asks for and how many chunks the sender actually pushes. */
function observe(channel: DriveChannel) {
  const needs: number[][] = []
  let chunks = 0
  const observed: DriveChannel = {
    ...channel,
    send: (message: ControlMessage) => {
      if (message.type === 'need') needs.push(message.indices)
      channel.send(message)
    },
    sendChunk: (header: ChunkHeader, data: Uint8Array) => {
      chunks++
      channel.sendChunk(header, data)
    },
    onMessage: (h) => channel.onMessage(h),
    onChunk: (h) => channel.onChunk(h),
    bufferedAmount: () => channel.bufferedAmount(),
    close: () => channel.close()
  }
  return { channel: observed, needs, chunks: () => chunks }
}

/** A receiver-side channel that goes dead after `limit` chunks: the process "crashed". */
function dyingAfter(channel: DriveChannel, limit: number): DriveChannel {
  let seen = 0
  let dead = false
  return {
    ...channel,
    send: (message) => {
      if (!dead) channel.send(message)
    },
    sendChunk: (h, d) => channel.sendChunk(h, d),
    onMessage: (handler) => channel.onMessage((m) => !dead && handler(m)),
    onChunk: (handler) =>
      channel.onChunk((h, d) => {
        if (dead) return
        if (++seen > limit) {
          dead = true
          return
        }
        handler(h, d)
      }),
    bufferedAmount: () => channel.bufferedAmount(),
    close: () => channel.close()
  }
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

async function crashHalfway(src: string, dst: string, size: number) {
  const total = chunkCount(size, selectChunkSize(size))
  const [senderCh, receiverCh] = createChannelPair()
  receiveFile(dst, dyingAfter(receiverCh, Math.floor(total / 2)), {
    transferId: 't1',
    expectedSize: size,
    persistResume: { intervalMs: 1 }
  }).catch(() => {})
  sendFile(src, senderCh, { transferId: 't1', digest: sha256 }).catch(() => {})
  // Let chunks land and the journal's periodic save run; then simply walk away (no flush).
  for (let i = 0; i < 50; i++) await tick(5)
  return total
}

describe('resume after the app or computer restarts', () => {
  it('continues from the .part on disk and only fetches the missing chunks', async () => {
    const size = 8 * 1024 * 1024
    const { src, dst, input } = await setup(size)
    const total = await crashHalfway(src, dst, size)

    const state = await loadResumeState(dst, size)
    expect(state).not.toBeNull()
    expect(state!.chunks).toBeGreaterThan(0)
    expect(state!.chunks).toBeLessThan(total)

    // "After reboot": a brand new session with a new transfer id.
    const [senderCh, receiverCh] = createChannelPair()
    const sender = observe(senderCh)
    const receiver = observe(receiverCh)
    const verified: number[] = []
    const [savedTo] = await Promise.all([
      receiveFile(dst, receiver.channel, {
        transferId: 't2',
        expectedSize: size,
        resumeBits: state!.bits,
        verifyResume: { digest: sha256 },
        persistResume: true,
        onVerified: (r) => verified.push(r.matched)
      }),
      sendFile(src, sender.channel, { transferId: 't2', digest: sha256 })
    ])

    expect(savedTo).toBe(dst)
    expect(verified).toEqual([state!.chunks])
    expect(receiver.needs[0]).toHaveLength(total - state!.chunks)
    expect(sender.chunks()).toBe(total - state!.chunks)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(input))).toBe(true)
    await expect(stat(`${dst}.part`)).rejects.toThrow()
    await expect(stat(resumeStatePath(dst))).rejects.toThrow()
  })

  it('re-downloads only the chunks that were damaged on disk', async () => {
    const size = 8 * 1024 * 1024
    const { src, dst, input } = await setup(size)
    const total = await crashHalfway(src, dst, size)
    const state = (await loadResumeState(dst, size))!

    // Scribble over chunk 0, which the state claims is good.
    const handle = await open(`${dst}.part`, 'r+')
    await handle.write(new Uint8Array(16).fill(0xee), 0, 16, 0)
    await handle.close()

    const [senderCh, receiverCh] = createChannelPair()
    const sender = observe(senderCh)
    let matched = -1
    await Promise.all([
      receiveFile(dst, receiverCh, {
        transferId: 't2',
        expectedSize: size,
        resumeBits: state.bits,
        verifyResume: { digest: sha256 },
        onVerified: (r) => (matched = r.matched)
      }),
      sendFile(src, sender.channel, { transferId: 't2', digest: sha256 })
    ])

    expect(matched).toBe(state.chunks - 1)
    expect(sender.chunks()).toBe(total - state.chunks + 1)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(input))).toBe(true)
  })

  it('falls back to a full download when the sender cannot verify (older version)', async () => {
    const size = 2 * 1024 * 1024
    const { src, dst, input } = await setup(size)
    const total = await crashHalfway(src, dst, size)
    const state = (await loadResumeState(dst, size))!

    const [senderCh, receiverCh] = createChannelPair()
    const sender = observe(senderCh)
    let unverifiable = false
    await Promise.all([
      receiveFile(dst, receiverCh, {
        transferId: 't2',
        expectedSize: size,
        resumeBits: state.bits,
        verifyResume: { digest: sha256 },
        onVerified: (r) => (unverifiable = r.unverifiable)
      }),
      // No digest: answers `verify` with `digests: null`.
      sendFile(src, sender.channel, { transferId: 't2' })
    ])

    expect(unverifiable).toBe(true)
    expect(sender.chunks()).toBe(total)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(input))).toBe(true)
  })

  it('keeps resume state when the download is cancelled, and drops it when discarded', async () => {
    const size = 4 * 1024 * 1024
    const { src, dst } = await setup(size)
    const [senderCh, receiverCh] = createChannelPair()
    const controller = new AbortController()
    let chunks = 0
    const receiving = receiveFile(dst, receiverCh, {
      transferId: 't1',
      expectedSize: size,
      persistResume: { intervalMs: 60_000 },
      onChunkWritten: () => {
        if (++chunks === 3) controller.abort()
      },
      signal: controller.signal
    })
    sendFile(src, senderCh, { transferId: 't1' }).catch(() => {})
    await expect(receiving).rejects.toThrow()

    // Saved on cancel even though the periodic timer never fired.
    const state = await loadResumeState(dst, size)
    expect(state?.chunks).toBeGreaterThanOrEqual(3)

    await discardPartial(dst)
    await expect(stat(resumeStatePath(dst))).rejects.toThrow()
    expect(await loadResumeState(dst, size)).toBeNull()
  })

  it('ignores resume state for a different file size or a missing .part', async () => {
    const size = 2 * 1024 * 1024
    const { src, dst } = await setup(size)
    await crashHalfway(src, dst, size)
    expect(await loadResumeState(dst, size)).not.toBeNull()
    expect(await loadResumeState(dst, size + 1)).toBeNull()
    await rm(`${dst}.part`)
    expect(await loadResumeState(dst, size)).toBeNull()
  })
})

describe('verifying a file that is already downloaded', () => {
  it('keeps an identical existing file instead of downloading a copy', async () => {
    const size = 3 * 1024 * 1024 + 17
    const { src, dst, input } = await setup(size)
    await writeFile(dst, input)

    const [senderCh, receiverCh] = createChannelPair()
    const sender = observe(senderCh)
    const [savedTo] = await Promise.all([
      verifyExistingFile(dst, receiverCh, { transferId: 'v', expectedSize: size, digest: sha256 }),
      sendFile(src, sender.channel, { transferId: 'v', digest: sha256 })
    ])

    expect(savedTo).toBe(dst)
    expect(sender.chunks()).toBe(0)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(input))).toBe(true)
  })

  it('rejects, without touching it, an existing file whose content differs', async () => {
    const size = 1024 * 1024
    const { src, dst } = await setup(size)
    const other = pattern(size, 1)
    await writeFile(dst, other)

    const [senderCh, receiverCh] = createChannelPair()
    const sending = sendFile(src, senderCh, { transferId: 'v', digest: sha256 })
    sending.catch(() => {})
    await expect(
      verifyExistingFile(dst, receiverCh, { transferId: 'v', expectedSize: size, digest: sha256 })
    ).rejects.toBeInstanceOf(VerifyMismatchError)
    await expect(sending).rejects.toThrow()
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(other))).toBe(true)
  })

  it('rejects an existing file of a different size', async () => {
    const size = 1024 * 1024
    const { src, dst } = await setup(size)
    await writeFile(dst, pattern(size - 1))

    const [senderCh, receiverCh] = createChannelPair()
    sendFile(src, senderCh, { transferId: 'v', digest: sha256 }).catch(() => {})
    await expect(
      verifyExistingFile(dst, receiverCh, { transferId: 'v', digest: sha256 })
    ).rejects.toBeInstanceOf(IntegrityError)
  })

  it('does not trust an existing file when the sender cannot hash', async () => {
    const size = 64 * 1024
    const { src, dst, input } = await setup(size)
    await writeFile(dst, input)

    const [senderCh, receiverCh] = createChannelPair()
    sendFile(src, senderCh, { transferId: 'v' }).catch(() => {})
    await expect(
      verifyExistingFile(dst, receiverCh, { transferId: 'v', expectedSize: size, digest: sha256 })
    ).rejects.toBeInstanceOf(VerifyMismatchError)
  })
})
