import { describe, expect, it } from 'vitest'
import { getShareLink } from './shareLink'

const TOPIC = 'a'.repeat(64)
const GB = 1024 ** 3
const LINK = { topic: TOPIC, totalSize: GB / 2, isPro: false, expiresAt: null }

describe('getShareLink', () => {
  it('gives the code and a browser link', () => {
    expect(getShareLink(LINK)).toEqual({
      code: TOPIC,
      link: `https://app.altersend.com/r#${TOPIC}`,
      needsPro: false
    })
  })

  it('gives only the code when a browser link needs Pro', () => {
    expect(getShareLink({ ...LINK, totalSize: 2 * GB })).toEqual({
      code: TOPIC,
      link: '',
      needsPro: true
    })
  })

  it('gives a browser link of any size once it is online', () => {
    const { code, link, needsPro } = getShareLink({
      ...LINK,
      totalSize: 2 * GB,
      expiresAt: 36e11
    })
    expect(needsPro).toBe(false)
    expect(code).toMatch(new RegExp(`^${TOPIC}-`))
    expect(link).toBe(`https://app.altersend.com/r#${code}`)
  })

  it('gives nothing to copy before there is a code', () => {
    expect(getShareLink({ ...LINK, topic: '' })).toEqual({ code: '', link: '', needsPro: false })
  })
})
