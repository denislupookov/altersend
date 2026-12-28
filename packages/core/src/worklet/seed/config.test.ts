import { describe, expect, it, beforeEach } from 'vitest'
import b4a from 'b4a'
import {
  addServingKey,
  configureSeeder,
  DEFAULT_SEEDER_KEY,
  isSeeder,
  seederPublicKey,
  seedingAvailable
} from './config'

const VALID = 'a1'.repeat(32)

describe('seeder config', () => {
  beforeEach(() => {
    configureSeeder(VALID)
  })

  it('accepts a 32-byte hex key', () => {
    expect(seedingAvailable()).toBe(true)
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(VALID)
  })

  it('has a valid key when the build does not name one', () => {
    configureSeeder(DEFAULT_SEEDER_KEY)
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(DEFAULT_SEEDER_KEY)
  })

  it('ignores a key of the wrong length', () => {
    configureSeeder('a1'.repeat(16))
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(VALID)
  })

  it('ignores a non-hex key', () => {
    configureSeeder('z'.repeat(64))
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(VALID)
  })

  it('leaves the key alone when nothing is passed', () => {
    configureSeeder(undefined)
    configureSeeder('')
    configureSeeder('   ')
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(VALID)
  })

  it('knows the seeder by the keys it serves shares with', () => {
    const serving = 'c3'.repeat(32)
    expect(isSeeder(serving)).toBe(false)
    addServingKey(serving)
    expect(isSeeder(serving)).toBe(true)
  })

  it('ignores a malformed serving key', () => {
    addServingKey('c3')
    expect(isSeeder('c3')).toBe(false)
  })

  it('carries on when a seeder does not say its serving key', () => {
    expect(() => addServingKey(undefined)).not.toThrow()
  })

  it('takes a new key when a valid one arrives', () => {
    const next = 'b2'.repeat(32)
    configureSeeder(next)
    expect(b4a.toString(seederPublicKey()!, 'hex')).toBe(next)
  })
})
