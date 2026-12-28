import { createCipheriv, randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import crypto from 'hypercore-crypto'
import { contentKey, counterBlock } from '@altersend/core/seeded'
import type { ChunkWriter } from '@altersend/drive'
import { seededSource } from '../seededShare'

const TOPIC = 'ab'.repeat(32)
const CHUNK = 64 * 1024
const DIGEST_CONTEXT = Buffer.from('altersend/content-chunk/v1')

async function setup() {
  const salt = randomBytes(32)
  const source = randomBytes(CHUNK * 2 + 321)
  const key = contentKey(TOPIC, 'f1', salt)
  const chunks: Uint8Array[] = []
  for (let offset = 0; offset < source.length; offset += CHUNK) {
    const cipher = createCipheriv('aes-256-ctr', key, counterBlock(offset))
    chunks.push(cipher.update(source.subarray(offset, offset + CHUNK)))
  }
  const out = Buffer.alloc(source.length)
  const sink: ChunkWriter = {
    allocate: async () => {},
    write: async (offset, data) => {
      out.set(data, offset)
    },
    finalize: async () => 'ok',
    abort: async () => {}
  }
  const digests = Buffer.concat(chunks.map((chunk) => crypto.hash([DIGEST_CONTEXT, chunk])))
  const writer = await seededSource(TOPIC, {
    transferId: 't',
    salt,
    expiresAt: 1,
    offers: [],
    digests: new Map([['f1', digests]])
  }).openWriter(
    { id: 'f1', transferId: 't', name: 'a.bin', path: '/a.bin', size: source.length, kind: 'file' },
    sink
  )
  await writer.allocate(source.length)
  return { source, chunks, out, writer }
}

describe('browser decryption of a stored share', () => {
  it('restores what the app encrypted, in any chunk order', async () => {
    const { source, chunks, out, writer } = await setup()
    for (const index of [2, 0, 1]) await writer.write(index * CHUNK, chunks[index])
    expect(out.equals(source)).toBe(true)
  })

  it('refuses a changed chunk before writing it', async () => {
    const { chunks, out, writer } = await setup()
    chunks[1][9] ^= 1
    await expect(writer.write(CHUNK, chunks[1])).rejects.toThrow(/does not match/)
    expect(out.every((byte) => byte === 0)).toBe(true)
  })
})
