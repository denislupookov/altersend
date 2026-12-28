import { describe, expect, it } from 'vitest'
import { buildLinkRows } from './linkRows'
import { initialLinksState } from './linkState'
import { accountSnapshot, DAY_MS, linkUpload, OTHER, savedLink, TOPIC } from './testing'

const NOW = Date.now()
const LATER = NOW + DAY_MS
const THIRD = 'd'.repeat(64)

const rows = (changes: Partial<typeof initialLinksState>) =>
  buildLinkRows({ ...initialLinksState, ...changes }, NOW)

describe('buildLinkRows', () => {
  it('puts unfinished uploads first', () => {
    const list = rows({
      links: [savedLink({ topic: OTHER })],
      uploads: { [TOPIC]: linkUpload({ phase: 'paused' }) }
    })
    expect(list.map(({ id }) => id)).toEqual([TOPIC, OTHER])
    expect(list[0].upload).toEqual({ phase: 'paused', percent: 46 })
  })

  it('adds links and uploads from other devices without a name', () => {
    const list = rows({
      account: accountSnapshot({
        links: [{ topic: null, discoveryKey: OTHER, bytes: 5, expiresAt: LATER }],
        uploads: [
          {
            topic: null,
            discoveryKey: THIRD,
            bytes: 9,
            receivedBytes: 4,
            holdEndsAt: LATER,
            active: false
          }
        ]
      })
    })
    expect(list).toMatchObject([
      { id: THIRD, isElsewhere: true, summary: null, size: 9, upload: { phase: 'paused' } },
      { id: OTHER, isElsewhere: true, summary: null, size: 5, upload: null }
    ])
  })

  it('leaves out a link that another device deleted, but not one that is newer', () => {
    const account = accountSnapshot({ syncedAt: 100 })
    const list = rows({
      account,
      links: [savedLink({ savedAt: 50 }), savedLink({ topic: OTHER, savedAt: 150 })]
    })
    expect(list.map(({ id }) => id)).toEqual([OTHER])
  })

  it('leaves out what has expired', () => {
    const list = rows({
      links: [savedLink({ expiresAt: NOW })],
      account: accountSnapshot({
        links: [{ topic: null, discoveryKey: OTHER, bytes: 5, expiresAt: NOW }]
      })
    })
    expect(list).toEqual([])
  })
})
