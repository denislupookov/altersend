import { describe, expect, it } from 'vitest'
import type { Translate } from '../i18n'
import { getLinkEnd, getLinkEndCopy } from './linkEnd'

const t: Translate = (key, options) => (options ? `${key} ${JSON.stringify(options)}` : key)

describe('getLinkEnd', () => {
  it('says nothing about a link without a date', () => {
    expect(getLinkEnd(null)).toBeNull()
  })

  it('separates a link that ran out from one taken offline early', () => {
    expect(getLinkEnd(100, 100)).toBe('expired')
    expect(getLinkEnd(101, 100)).toBe('gone')
  })
})

describe('getLinkEndCopy', () => {
  it('never tells the receiver a date', () => {
    expect(getLinkEndCopy(t, 'expired').title).toBe('receive:link.expiredTitle')
    expect(getLinkEndCopy(t, 'gone').title).toBe('receive:link.goneTitle')
  })
})
