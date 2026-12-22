import { describe, expect, it } from 'vitest'
import {
  composeInviteText,
  isPushDirectory,
  parseInviteCounts,
  type PushDirectory
} from './inviteText'

const labels = (word: string) =>
  Array.from({ length: 101 }, (_, count) => `${count} ${word}${count === 1 ? '' : 's'}`)

const directory: PushDirectory = {
  version: 1,
  strings: {
    channel: 'Incoming files',
    body: 'Wants to send you {items} ({size}). Tap to receive.',
    bodyNoSize: 'Wants to send you {items}. Tap to receive.',
    bodyUnknown: 'Wants to send you something. Tap to receive.'
  },
  labels: { files: labels('file'), texts: labels('text'), items: labels('item') },
  devices: {}
}

describe('composeInviteText', () => {
  it('names the device and describes the files with their size', () => {
    const counts = parseInviteCounts(
      JSON.stringify({ type: 'invite', fileCount: 4, textCount: 0, totalSize: 1_258_291 })
    )
    expect(composeInviteText(directory, 'MacBook', counts)).toEqual({
      title: 'MacBook',
      body: 'Wants to send you 4 files (1.2 MB). Tap to receive.'
    })
  })

  it('counts files and texts together as items', () => {
    const counts = { fileCount: 2, textCount: 1, totalSize: 0 }
    expect(composeInviteText(directory, 'MacBook', counts).body).toBe(
      'Wants to send you 3 items. Tap to receive.'
    )
  })

  it('falls back to the generic sentence when the invite cannot be read', () => {
    expect(composeInviteText(directory, 'MacBook', null)).toEqual({
      title: 'MacBook',
      body: 'Wants to send you something. Tap to receive.'
    })
  })

  it('falls back when the count is beyond the label table', () => {
    const counts = { fileCount: 500, textCount: 0, totalSize: 10 }
    expect(composeInviteText(directory, 'MacBook', counts).body).toBe(directory.strings.bodyUnknown)
  })

  it('ignores decrypted messages that are not invites', () => {
    expect(parseInviteCounts(JSON.stringify({ type: 'invite-response' }))).toBeNull()
    expect(parseInviteCounts('{oops')).toBeNull()
    expect(parseInviteCounts(null)).toBeNull()
  })
})

describe('isPushDirectory', () => {
  it('accepts a complete directory', () => {
    expect(isPushDirectory({ ...directory, devices: { abc: { name: 'Mac', key: 'ff' } } })).toBe(
      true
    )
  })

  it('rejects directories missing strings, labels or device fields', () => {
    expect(isPushDirectory({ ...directory, labels: undefined })).toBe(false)
    expect(isPushDirectory({ ...directory, strings: { body: 'x' } })).toBe(false)
    expect(isPushDirectory({ ...directory, devices: { abc: { name: 'Mac' } } })).toBe(false)
    expect(isPushDirectory(null)).toBe(false)
  })
})
