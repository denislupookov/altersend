import { describe, it, expect, afterEach } from 'vitest'
import { mkdtemp, writeFile, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import SecretStream from '@hyperswarm/secret-stream'
import { Duplex } from 'streamx'
import type { PeerSocket } from 'hyperswarm'
import { PeerDrive } from './drive'
import { TransferReceiver } from './receiver'
import type { DownloaderCallbacks } from './download-events'
import type { DownloadFileRequest } from '../rpc/protocol'

function socketPair(): [PeerSocket, PeerSocket] {
  const a = new Duplex({
    write(data: Uint8Array, cb: () => void) {
      b.push(data)
      cb()
    }
  })
  const b = new Duplex({
    write(data: Uint8Array, cb: () => void) {
      a.push(data)
      cb()
    }
  })
  return [
    new SecretStream(true, a) as unknown as PeerSocket,
    new SecretStream(false, b) as unknown as PeerSocket
  ]
}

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

interface RunOptions {
  abortAfterBytes?: number
}

/**
 * One download over a fresh encrypted socket pair, as a new session would do it. Returns how many
 * bytes the receiver reported, and how many file bytes actually crossed the wire.
 */
async function run(
  receiver: TransferReceiver,
  request: DownloadFileRequest,
  src: string,
  { abortAfterBytes }: RunOptions = {}
) {
  const [socketA, socketB] = socketPair()
  const senderSide = PeerDrive.create(socketA)!
  const receiverSide = PeerDrive.create(socketB)!
  await senderSide.supported

  let wireBytes = 0
  const writable = socketA as unknown as {
    write: (data: Uint8Array, ...rest: unknown[]) => boolean
  }
  const originalWrite = writable.write.bind(writable)
  writable.write = (data, ...rest) => {
    wireBytes += data.byteLength
    return originalWrite(data, ...rest)
  }

  const controller = new AbortController()
  let lastProgress = 0
  let starts = 0
  const callbacks: DownloaderCallbacks = {
    onFileStart: () => {
      starts++
      senderSide
        .serve(request.fileId, 'in.bin', src)
        .catch((err) => console.error('test setup failed', err))
    },
    onFileProgress: (event) => {
      lastProgress = event.bytesTransferred ?? 0
      if (abortAfterBytes !== undefined && lastProgress >= abortAfterBytes) controller.abort()
    },
    onFileComplete: () => {},
    onFileError: () => {}
  }

  const [result] = await receiver.downloadFiles(
    [request],
    callbacks,
    async () => receiverSide.session(request.fileId),
    controller.signal
  )
  senderSide.destroy()
  receiverSide.destroy()
  return { result, lastProgress, wireBytes, starts }
}

const SIZE = 8 * 1024 * 1024

async function setup() {
  dir = await mkdtemp(join(tmpdir(), 'core-crash-'))
  const src = join(dir, 'in.bin')
  const dst = join(dir, 'out.bin')
  const input = pattern(SIZE)
  await writeFile(src, input)
  const request = (fileId: string, extra: Partial<DownloadFileRequest> = {}) =>
    ({
      transferId: `t-${fileId}`,
      fileId,
      path: '/in.bin',
      name: 'in.bin',
      size: SIZE,
      targetPath: dst,
      ...extra
    }) satisfies DownloadFileRequest
  return { src, dst, input, request }
}

describe('a download interrupted by an app restart', () => {
  it('continues from the bytes already on disk in a brand-new session', async () => {
    const { src, dst, input, request } = await setup()

    const before = new TransferReceiver()
    const first = await run(before, request('f1'), src, { abortAfterBytes: SIZE / 2 })
    expect(first.result.ok).toBe(false)
    expect(first.lastProgress).toBeGreaterThan(0)
    expect(first.lastProgress).toBeLessThan(SIZE)
    // App quits: the worklet is destroyed. The partial must survive.
    await before.destroy()
    expect((await stat(`${dst}.part`)).size).toBe(SIZE)
    await stat(`${dst}.part.resume`)

    // App starts again, user re-opens the link: new receiver, new file id from a new offer.
    const after = new TransferReceiver()
    const second = await run(after, request('f2'), src)
    expect(second.result.ok).toBe(true)
    expect(second.result.savedTo).toBe(dst)
    // Only the missing part (plus digests and framing) crossed the wire, not the whole file.
    expect(second.wireBytes).toBeLessThan(SIZE - first.lastProgress + 256 * 1024)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(input))).toBe(true)
    await expect(stat(`${dst}.part`)).rejects.toThrow()
    await expect(stat(`${dst}.part.resume`)).rejects.toThrow()
  })

  it('keeps partial downloads when the session is released, and drops them on reset', async () => {
    const { src, dst, request } = await setup()
    const receiver = new TransferReceiver()
    await run(receiver, request('f1'), src, { abortAfterBytes: SIZE / 4 })

    await receiver.release()
    await stat(`${dst}.part`)
    await stat(`${dst}.part.resume`)

    const again = new TransferReceiver()
    await run(again, request('f2'), src, { abortAfterBytes: SIZE / 4 })
    await again.reset()
    await expect(stat(`${dst}.part`)).rejects.toThrow()
    await expect(stat(`${dst}.part.resume`)).rejects.toThrow()
  })

  it('starts over safely when the sender now offers a different file under the same name', async () => {
    const { src, dst, request } = await setup()
    await run(new TransferReceiver(), request('f1'), src, { abortAfterBytes: SIZE / 2 })

    const changed = pattern(SIZE, 5)
    await writeFile(src, changed)
    const result = await run(new TransferReceiver(), request('f2'), src)
    expect(result.result.ok).toBe(true)
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(changed))).toBe(true)
  })
})

describe('a file that is already downloaded', () => {
  it('is verified and kept instead of downloading a "name (1)" copy', async () => {
    const { src, dst, input, request } = await setup()
    await writeFile(dst, input)

    const { result, wireBytes } = await run(new TransferReceiver(), request('f1'), src)
    expect(result.ok).toBe(true)
    expect(result.savedTo).toBe(dst)
    expect(wireBytes).toBeLessThan(SIZE / 8)
    await expect(stat(join(dir, 'out (1).bin'))).rejects.toThrow()
  })

  it('is not re-downloaded on "replace" when the content is identical', async () => {
    const { src, dst, input, request } = await setup()
    await writeFile(dst, input)

    const { result, wireBytes } = await run(
      new TransferReceiver(),
      request('f1', { overwrite: true }),
      src
    )
    expect(result.ok).toBe(true)
    expect(result.savedTo).toBe(dst)
    expect(wireBytes).toBeLessThan(SIZE / 8)
  })

  it('is left untouched when its content differs, and the download goes beside it', async () => {
    const { src, dst, input, request } = await setup()
    const other = pattern(SIZE, 9)
    await writeFile(dst, other)

    const { result, starts } = await run(new TransferReceiver(), request('f1'), src)
    expect(starts).toBe(2)
    expect(result.ok).toBe(true)
    expect(result.savedTo).toBe(join(dir, 'out (1).bin'))
    expect(Buffer.from(await readFile(dst)).equals(Buffer.from(other))).toBe(true)
    expect(Buffer.from(await readFile(result.savedTo!)).equals(Buffer.from(input))).toBe(true)
  })
})
