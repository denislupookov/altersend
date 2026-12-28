import { beforeEach, describe, expect, it, vi } from 'vitest'
import { onLinkOnline } from './linkOnline'
import { initialLinksState } from './linkState'
import {
  bindLinksStorage,
  putUpload,
  rememberLink,
  removeUpload,
  useLinksStore
} from './linksStore'
import { savedLink } from './testing'

const LINK = savedLink()
const UPLOAD = {
  topic: LINK.topic,
  summary: LINK,
  phase: 'uploading',
  bytesTransferred: 1,
  totalBytes: 2
} as const

beforeEach(() => useLinksStore.setState(initialLinksState, true))

describe('onLinkOnline', () => {
  it('tells once when an upload turns into a link', () => {
    const listener = vi.fn()
    const stop = onLinkOnline(listener)
    putUpload(UPLOAD)
    rememberLink(LINK)
    removeUpload(LINK.topic)
    stop()
    expect(listener).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledWith(LINK)
  })

  it('says nothing about links that were saved before', () => {
    const listener = vi.fn()
    const stop = onLinkOnline(listener)
    bindLinksStorage({
      read: () => JSON.stringify({ links: [LINK], account: null }),
      write: () => undefined
    })
    stop()
    expect(listener).not.toHaveBeenCalled()
  })
})
