import { describe, expect, it } from 'vitest'
import b4a from 'b4a'
import { BytesReader } from '../../seed/bytes-reader'
import { contentKey, newContentSalt } from './content-key'
import { cipherAt } from './content-cipher'
import { EncryptingReader } from './encrypting-reader'

const TOPIC = 'a'.repeat(64)
const SALT = new Uint8Array(32).fill(9)
const CHUNK = 64 * 1024

function plaintext(size: number): Uint8Array {
  const bytes = b4a.alloc(size)
  for (let i = 0; i < size; i++) bytes[i] = (i * 31) % 251
  return bytes
}

describe('content cipher', () => {
  it('derives a 32-byte key that varies per topic and file', () => {
    const key = contentKey(TOPIC, 'file-1', SALT)
    expect(key.length).toBe(32)
    expect(b4a.equals(key, contentKey(TOPIC, 'file-1', SALT))).toBe(true)
    expect(b4a.equals(key, contentKey(TOPIC, 'file-2', SALT))).toBe(false)
    expect(b4a.equals(key, contentKey('b'.repeat(64), 'file-1', SALT))).toBe(false)
  })

  it('leaves length unchanged and the bytes unreadable in transit', async () => {
    const key = contentKey(TOPIC, 'file-1', SALT)
    const source = plaintext(CHUNK)
    const reader = new EncryptingReader(new BytesReader(source), key, new Map())

    const encrypted = await reader.read(0, CHUNK)

    expect(encrypted.length).toBe(CHUNK)
    expect(b4a.equals(encrypted, source)).toBe(false)
  })

  it('produces a different stream under a different key', async () => {
    const source = plaintext(CHUNK)
    const a = await new EncryptingReader(
      new BytesReader(source),
      contentKey(TOPIC, 'a', SALT),
      new Map()
    ).read(0, CHUNK)
    const b = await new EncryptingReader(
      new BytesReader(source),
      contentKey(TOPIC, 'b', SALT),
      new Map()
    ).read(0, CHUNK)

    expect(b4a.equals(a, b)).toBe(false)
  })

  it('gives a different key per salt, so one file id never reuses a keystream', () => {
    const a = contentKey(TOPIC, 'file-1', newContentSalt())
    const b = contentKey(TOPIC, 'file-1', newContentSalt())

    expect(b4a.equals(a, b)).toBe(false)
  })

  it('refuses a salt of the wrong size', () => {
    expect(() => contentKey(TOPIC, 'file-1', new Uint8Array(16))).toThrow(/32 bytes/)
  })

  it('rejects an offset that is not block aligned', () => {
    expect(() => cipherAt(contentKey(TOPIC, 'file-1', SALT), 100, b4a.alloc(16))).toThrow(/aligned/)
  })
})
