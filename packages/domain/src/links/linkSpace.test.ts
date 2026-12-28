import { describe, expect, it } from 'vitest'
import { formatFreeSpace, formatSpace, getLinkSpace, getRoom } from './linkSpace'

const MB = 1024 ** 2
const GB = 1024 ** 3

describe('link space', () => {
  it.each([
    [1 * GB, { left: 3 * GB, isAlmostFull: false, isFull: false, isOver: false }],
    [3.7 * GB, { isAlmostFull: true, isFull: false, isOver: false }],
    [4 * GB, { left: 0, share: 1, isFull: true, isOver: false }],
    [5 * GB, { left: 0, share: 1, isFull: true, isOver: true }]
  ])('with %d bytes used', (used, expected) => {
    expect(getLinkSpace({ used, limit: 4 * GB })).toMatchObject(expected)
  })

  it('tells full space from files that never fit', () => {
    const space = { used: 3 * GB, limit: 4 * GB }
    expect(getRoom(GB, space)).toBe('fits')
    expect(getRoom(2 * GB, space)).toBe('full')
    expect(getRoom(5 * GB, space)).toBe('tooBig')
  })

  it('lets the upload try when the space is not known yet', () => {
    expect(getRoom(99 * GB, null)).toBe('fits')
  })

  it.each([
    [0, '0 GB'],
    [4 * GB, '4 GB'],
    [1.5 * GB, '1.5 GB']
  ])('writes %d as %s', (bytes, text) => {
    expect(formatSpace(bytes)).toBe(text)
  })

  it.each([
    [0, '0 GB'],
    [10 * GB, '10 GB'],
    [10 * GB - 40 * MB, '9.9 GB'],
    [9.9 * GB, '9.9 GB'],
    [GB - 1, '1023.9 MB'],
    [3 * MB, '3 MB'],
    [500 * 1024, '500.0 KB']
  ])('never promises more free space than %d bytes', (bytes, text) => {
    expect(formatFreeSpace(bytes)).toBe(text)
  })
})
