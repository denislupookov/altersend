import { describe, expect, it } from 'vitest'
import { splitAround } from './splitAround'

describe('splitAround', () => {
  it.each([
    ['3.2 GB free', '3.2 GB', ['', '3.2 GB', ' free']],
    ['Свободно 3.2 GB', '3.2 GB', ['Свободно ', '3.2 GB', '']],
    ['No space left', '', ['', 'No space left', '']],
    ['No space left', '0 GB', ['', 'No space left', '']]
  ])('splits %s around %s', (text, part, expected) => {
    expect(splitAround(text, part)).toEqual(expected)
  })
})
