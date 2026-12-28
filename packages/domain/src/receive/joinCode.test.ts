import { describe, expect, it } from 'vitest'
import {
  buildJoinCode,
  buildJoinUrl,
  buildPairUrl,
  buildWebReceiveUrl,
  extractJoinCode,
  extractLinkExpiry,
  parseJoinLink
} from './joinCode'

const validCode = 'a'.repeat(64)

describe('extractJoinCode', () => {
  it('returns null on empty input', () => {
    expect(extractJoinCode('')).toBeNull()
    expect(extractJoinCode('   ')).toBeNull()
  })

  it('extracts a 64-char hex substring from a longer string', () => {
    expect(extractJoinCode(`prefix-${validCode}-suffix`)).toBe(validCode)
  })

  it('normalizes the result to lowercase', () => {
    expect(extractJoinCode('F'.repeat(64))).toBe('f'.repeat(64))
  })

  it('returns null when no hex sequence of the right length is present', () => {
    expect(extractJoinCode('abc-def')).toBeNull()
  })
})

describe('link expiry', () => {
  const topic = 'ab'.repeat(32)
  const expiresAt = 1_798_675_200_000

  it('travels inside the link and leaves the code readable', () => {
    const link = buildWebReceiveUrl(topic, undefined, expiresAt)
    expect(extractLinkExpiry(link)).toBe(expiresAt)
    expect(extractJoinCode(link)).toBe(topic)
  })

  it('survives text around the link', () => {
    const link = buildWebReceiveUrl(topic, undefined, expiresAt)
    expect(extractLinkExpiry(`Here: ${link}. Thanks`)).toBe(expiresAt)
  })

  it.each([buildWebReceiveUrl(topic), topic, `${topic}-`, `${topic}-zzzzzzzzzzzz`, ''])(
    'is missing in %s',
    (value) => {
      expect(extractLinkExpiry(value)).toBeNull()
    }
  )
})

describe('buildJoinCode', () => {
  const topic = 'ef'.repeat(32)

  it.each([null, 1_798_675_200_000])('is what follows # in the link, end %s', (expiresAt) => {
    const link = buildWebReceiveUrl(topic, undefined, expiresAt)
    expect(buildJoinCode(topic, expiresAt)).toBe(link.split('#')[1])
  })
})

describe('parseJoinLink', () => {
  const topic = 'cd'.repeat(32)
  const expiresAt = 1_798_675_200_000

  it('reads a bare code', () => {
    expect(parseJoinLink(`  ${topic.toUpperCase()}\n`)).toEqual({ topic, expiresAt: null })
  })

  it.each([
    buildWebReceiveUrl(topic, undefined, expiresAt),
    buildJoinUrl(topic, expiresAt),
    buildJoinCode(topic, expiresAt),
    `2 files (3 MB)\n${buildWebReceiveUrl(topic, undefined, expiresAt)}`
  ])('reads the code and its end from %s', (value) => {
    expect(parseJoinLink(value)).toEqual({ topic, expiresAt })
  })

  it.each(['', 'abc', `${topic}0`, buildPairUrl(topic)])('refuses %s', (value) => {
    expect(parseJoinLink(value)).toBeNull()
  })
})
