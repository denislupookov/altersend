import { describe, expect, it } from 'vitest'
import b4a from 'b4a'
import { CONTENT_DIGEST_BYTES, chunkDigest } from './content-hash'

describe('content hash', () => {
  it('digests a chunk to a stable 32 bytes', () => {
    const chunk = b4a.alloc(1024, 3)
    expect(chunkDigest(chunk).length).toBe(CONTENT_DIGEST_BYTES)
    expect(b4a.equals(chunkDigest(chunk), chunkDigest(b4a.from(chunk)))).toBe(true)
  })

  it('notices a single flipped bit', () => {
    const chunk = b4a.alloc(1024, 3)
    const tampered = b4a.from(chunk)
    tampered[500] ^= 0x01
    expect(b4a.equals(chunkDigest(chunk), chunkDigest(tampered))).toBe(false)
  })
})
