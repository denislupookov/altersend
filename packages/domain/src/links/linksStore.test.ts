import { beforeEach, describe, expect, it, vi } from 'vitest'
import { initialLinksState } from './linkState'
import {
  bindLinksStorage,
  parseSavedState,
  putUpload,
  rememberLink,
  reportUpload,
  saveAccount,
  savePlanSpace,
  useLinksStore
} from './linksStore'
import { accountSnapshot, DAY_MS, linkUpload, OTHER, savedLink, TOPIC } from './testing'

let disk: string | null

const restart = () => {
  useLinksStore.setState(initialLinksState, true)
  bindLinksStorage({ read: () => disk, write: (value) => (disk = value) })
}
const topics = () => useLinksStore.getState().links.map(({ topic }) => topic)

beforeEach(() => {
  disk = null
  restart()
})

describe('links on this device', () => {
  it('survive a restart, newest first, without the expired ones', () => {
    rememberLink(savedLink({ topic: OTHER }))
    rememberLink(savedLink())
    restart()
    expect(topics()).toEqual([TOPIC, OTHER])

    disk = JSON.stringify({ links: [savedLink({ topic: OTHER, expiresAt: 1 }), savedLink()] })
    restart()
    expect(topics()).toEqual([TOPIC])
  })

  it('leave the list the moment their time is up', () => {
    vi.useFakeTimers()
    try {
      rememberLink(savedLink({ expiresAt: Date.now() + DAY_MS }))
      rememberLink(savedLink({ topic: OTHER, expiresAt: Date.now() + 2 * DAY_MS }))
      vi.advanceTimersByTime(DAY_MS + 1)
      expect(topics()).toEqual([OTHER])
      vi.advanceTimersByTime(DAY_MS)
      expect(topics()).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })

  it('are checked at most once an hour when this device has the wrong date', () => {
    vi.useFakeTimers()
    const wait = vi.spyOn(globalThis, 'setTimeout')
    try {
      rememberLink(savedLink({ expiresAt: Date.now() + 40 * DAY_MS }))
      expect(wait).toHaveBeenLastCalledWith(expect.any(Function), DAY_MS / 24)
    } finally {
      wait.mockRestore()
      vi.useRealTimers()
    }
  })

  it('keep a link once when it is uploaded again', () => {
    rememberLink(savedLink())
    rememberLink(savedLink({ expiresAt: Date.now() + 2 * DAY_MS }))
    expect(topics()).toEqual([TOPIC])
  })

  it('keep the last known space, marked as old', () => {
    saveAccount(accountSnapshot({ used: 500 }))
    expect(useLinksStore.getState().isAccountStale).toBe(false)
    restart()
    expect(useLinksStore.getState()).toMatchObject({ account: { used: 500 }, isAccountStale: true })
  })

  it('keep the last known plan sizes, marked as old', () => {
    savePlanSpace({ pro: 5, max: 50 })
    restart()
    expect(useLinksStore.getState()).toMatchObject({
      planSpace: { pro: 5, max: 50 },
      isPlanSpaceStale: true
    })
  })

  it.each([null, '', '{', '[]', 'null', '{"links":3,"account":{},"planSpace":{"pro":"5"}}'])(
    'read %s as nothing',
    (raw) => {
      expect(parseSavedState(raw)).toEqual({ links: [], account: null, planSpace: null })
    }
  )

  it('drop damaged entries and keep the good ones', () => {
    const good = savedLink()
    const raw = JSON.stringify({
      links: [null, { topic: TOPIC }, { ...good, expiresAt: 'x' }, good]
    })
    expect(parseSavedState(raw).links).toEqual([good])
  })
})

describe('upload progress', () => {
  it('does not bring a paused upload back to life when it arrives late', () => {
    putUpload(linkUpload({ phase: 'paused' }))
    reportUpload(TOPIC, { phase: 'uploading', bytesTransferred: 900 })
    expect(useLinksStore.getState().uploads[TOPIC]).toEqual(linkUpload({ phase: 'paused' }))
  })

  it('is ignored for an upload that is gone', () => {
    reportUpload(TOPIC, { phase: 'waiting' })
    expect(useLinksStore.getState().uploads).toEqual({})
  })
})
