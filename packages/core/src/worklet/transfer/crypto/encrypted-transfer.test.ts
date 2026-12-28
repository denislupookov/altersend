import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chunkRange, receiveFile, selectChunkSize, SenderSession } from '@altersend/drive'
import type { ChunkHeader, ControlMessage, DriveChannel } from '@altersend/drive'
import b4a from 'b4a'
import { BytesReader } from '../../seed/bytes-reader'
import { cipherAt } from './content-cipher'
import { chunkDigest } from './content-hash'
import { contentKey } from './content-key'
import { EncryptingReader } from './encrypting-reader'
import { DecryptingWriter } from './decrypting-writer'

const TOPIC = 'c'.repeat(64)
const SALT = new Uint8Array(32).fill(4)
const FILE_ID = 'file-1'

class LoopbackChannel implements DriveChannel {
  peer!: LoopbackChannel
  readonly sent: Uint8Array[] = []
  private messageHandler?: (message: ControlMessage) => void
  private chunkHandler?: (header: ChunkHeader, data: Uint8Array) => void
  private readonly pendingMessages: ControlMessage[] = []
  private readonly pendingChunks: Array<{ header: ChunkHeader; data: Uint8Array }> = []

  send(message: ControlMessage): void {
    queueMicrotask(() => this.peer.deliverMessage(message))
  }

  sendChunk(header: ChunkHeader, data: Uint8Array): void {
    const copy = data.slice()
    this.sent.push(copy)
    queueMicrotask(() => this.peer.deliverChunk(header, copy))
  }

  onMessage(handler: (message: ControlMessage) => void): void {
    this.messageHandler = handler
    for (const message of this.pendingMessages.splice(0)) handler(message)
  }

  onChunk(handler: (header: ChunkHeader, data: Uint8Array) => void): void {
    this.chunkHandler = handler
    for (const { header, data } of this.pendingChunks.splice(0)) handler(header, data)
  }

  bufferedAmount(): number {
    return 0
  }

  close(): void {}

  private deliverMessage(message: ControlMessage): void {
    if (this.messageHandler) this.messageHandler(message)
    else this.pendingMessages.push(message)
  }

  private deliverChunk(header: ChunkHeader, data: Uint8Array): void {
    if (this.chunkHandler) this.chunkHandler(header, data)
    else this.pendingChunks.push({ header, data })
  }
}

function channelPair(): [LoopbackChannel, LoopbackChannel] {
  const a = new LoopbackChannel()
  const b = new LoopbackChannel()
  a.peer = b
  b.peer = a
  return [a, b]
}

function pseudoRandom(length: number): Uint8Array {
  const out = new Uint8Array(length)
  let x = 7
  for (let i = 0; i < length; i++) {
    x = (x * 1664525 + 1013904223) >>> 0
    out[i] = x & 0xff
  }
  return out
}

let dir = ''

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'altersend-crypto-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

function digestsOf(bytes: Uint8Array, key: Uint8Array): Uint8Array {
  const chunkSize = selectChunkSize(bytes.length)
  const digests: Uint8Array[] = []
  for (let index = 0; index * chunkSize < bytes.length; index++) {
    const { offset, length } = chunkRange(index, bytes.length, chunkSize)
    digests.push(chunkDigest(cipherAt(key, offset, bytes.subarray(offset, offset + length))))
  }
  return b4a.concat(digests)
}

async function transfer(source: Uint8Array, readKey: Uint8Array, digests: Uint8Array) {
  const [senderChannel, receiverChannel] = channelPair()
  const receiving = receiveFile(join(dir, 'output.bin'), receiverChannel, {
    transferId: FILE_ID,
    expectedSize: source.length,
    wrapWriter: (writer) =>
      new DecryptingWriter(
        writer,
        (offset, data) => cipherAt(contentKey(TOPIC, FILE_ID, SALT), offset, data),
        digests
      )
  })
  const reader = new EncryptingReader(new BytesReader(source), readKey, new Map())
  const sending = new SenderSession(reader, senderChannel, {
    transferId: FILE_ID,
    name: 'blob'
  }).start()
  const [received] = await Promise.allSettled([receiving, sending])
  return { received, sent: senderChannel.sent }
}

describe('encrypted drive transfer', () => {
  const key = contentKey(TOPIC, FILE_ID, SALT)

  it('delivers the original file while only ciphertext crosses the channel', async () => {
    const source = pseudoRandom(700 * 1024)
    const { received, sent } = await transfer(source, key, digestsOf(source, key))

    if (received.status === 'rejected') throw received.reason
    expect(b4a.equals(await readFile(received.value), source)).toBe(true)
    expect(sent.length).toBeGreaterThan(1)
    let offset = 0
    for (const frame of sent) {
      expect(b4a.equals(frame, source.subarray(offset, offset + frame.length))).toBe(false)
      offset += frame.length
    }
  })

  it('refuses bytes the sender did not commit to, and writes nothing', async () => {
    const source = pseudoRandom(300 * 1024)
    const other = contentKey(TOPIC, 'other-file', SALT)
    const { received } = await transfer(source, other, digestsOf(source, key))

    expect(received).toMatchObject({ status: 'rejected', reason: { name: 'IntegrityError' } })
    await expect(readFile(join(dir, 'output.bin'))).rejects.toThrow()
  })
})
