import { describe, expect, it } from 'vitest'
import b4a from 'b4a'
import type { TransferOffer } from '../transfer/control-channel'
import { newContentSalt } from '../transfer/crypto/content-key'
import { openManifest, sealManifest, type SeedManifest } from './manifest'

const TOPIC = 'ab'.repeat(32)

function manifest(overrides: Partial<SeedManifest> = {}): SeedManifest {
  const offers: TransferOffer[] = [
    {
      id: 'f1',
      transferId: 't1',
      name: 'tax return.pdf',
      path: '/tax return.pdf',
      size: 100_000,
      kind: 'file'
    },
    { id: 'n1', transferId: 't1', kind: 'text', content: 'door code 1234' }
  ]
  return {
    transferId: 't1',
    salt: newContentSalt(),
    expiresAt: 5000,
    offers,
    digests: new Map([['f1', b4a.alloc(64, 7)]]),
    ...overrides
  }
}

describe('sealed manifest', () => {
  it('opens with the join code and returns files, text and digests', () => {
    const original = manifest()
    const opened = openManifest(TOPIC, sealManifest(TOPIC, original))
    expect(opened?.offers).toEqual(original.offers)
    expect(opened?.expiresAt).toBe(5000)
    expect(b4a.equals(opened!.salt, original.salt)).toBe(true)
    expect(b4a.equals(opened!.digests.get('f1')!, original.digests.get('f1')!)).toBe(true)
  })

  it('shows neither names nor text to whoever stores it', () => {
    const stored = b4a.toString(sealManifest(TOPIC, manifest()), 'latin1')
    expect(stored).not.toContain('tax return')
    expect(stored).not.toContain('door code')
  })

  it('does not open with another code', () => {
    expect(openManifest('cd'.repeat(32), sealManifest(TOPIC, manifest()))).toBeNull()
  })

  it('does not open when any part was changed', () => {
    const sealed = sealManifest(TOPIC, manifest())
    for (const index of [0, 33, 50, sealed.length - 1]) {
      const tampered = b4a.from(sealed)
      tampered[index] ^= 1
      expect(openManifest(TOPIC, tampered)).toBeNull()
    }
    expect(openManifest(TOPIC, sealed.subarray(0, 40))).toBeNull()
  })

  it('refuses a file whose digests do not cover it', () => {
    const short = manifest({ digests: new Map([['f1', b4a.alloc(32)]]) })
    expect(openManifest(TOPIC, sealManifest(TOPIC, short))).toBeNull()
    const missing = manifest({ digests: new Map() })
    expect(openManifest(TOPIC, sealManifest(TOPIC, missing))).toBeNull()
  })
})
