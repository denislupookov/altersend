import { describe, expect, it } from 'vitest'
import type { SelectedFile } from '../send/draftTypes'
import { activeSavedLinks, linkLabel, summarizeLink } from './savedLink'
import { savedLink } from './testing'

const t = (key: string, options?: Record<string, unknown>) =>
  `${key} ${JSON.stringify(options ?? {})}`

const file = (name: string, size: number) =>
  ({ id: name, name, path: `/${name}`, size, kind: 'file' }) as SelectedFile
const text = (preview: string) =>
  ({ id: preview, name: preview, text: preview, kind: 'text' }) as unknown as SelectedFile

describe('summarizeLink', () => {
  it('names the link after the first file and counts the rest', () => {
    expect(summarizeLink([file('a.mov', 10), file('b.mov', 5), text('hello')])).toEqual({
      name: 'a.mov',
      moreCount: 2,
      fileCount: 2,
      textCount: 1,
      totalSize: 15
    })
  })

  it('keeps nothing of a text snippet but the count', () => {
    const summary = summarizeLink([text('my secret')])
    expect(summary).toMatchObject({ name: null, textCount: 1, totalSize: 0 })
    expect(JSON.stringify(summary)).not.toContain('secret')
  })
})

describe('linkLabel', () => {
  it('shows the name alone for one item', () => {
    expect(linkLabel(savedLink(), t)).toBe('a.mov')
  })

  it('adds the number of other items', () => {
    expect(linkLabel(savedLink({ moreCount: 2 }), t)).toBe(
      'send:links.nameAndMore {"name":"a.mov","count":2}'
    )
  })
})

describe('activeSavedLinks', () => {
  it('leaves out links that have expired', () => {
    const live = savedLink({ expiresAt: 1001 })
    expect(activeSavedLinks([savedLink({ expiresAt: 1000 }), live], 1000)).toEqual([live])
  })
})
