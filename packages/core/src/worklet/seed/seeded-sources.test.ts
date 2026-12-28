import { describe, expect, it } from 'vitest'
import { newContentSalt } from '../transfer/crypto/content-key'
import { SeededSources } from './seeded-sources'

const manifest = {
  transferId: 't1',
  salt: newContentSalt(),
  expiresAt: 1,
  offers: [],
  digests: new Map([['f1', new Uint8Array(32)]])
}

describe('seeded sources', () => {
  it('finds a seeder by transfer until that peer leaves', () => {
    const sources = new SeededSources()
    sources.add('p1', manifest)
    expect(sources.peerFor('t1')).toBe('p1')
    expect(sources.peerFor('t2')).toBeNull()
    sources.remove('p1')
    expect(sources.peerFor('t1')).toBeNull()
  })

  it('decrypts only files the manifest lists', () => {
    const sources = new SeededSources()
    sources.add('p1', manifest)
    expect(sources.decryptor('p1', 'ab'.repeat(32), 'f1')).toBeTypeOf('function')
    expect(sources.decryptor('p1', 'ab'.repeat(32), 'f2')).toBeNull()
    expect(sources.decryptor('p2', 'ab'.repeat(32), 'f1')).toBeNull()
  })
})
