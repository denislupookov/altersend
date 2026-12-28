import { describe, expect, it } from 'vitest'
import { getQrShape } from './qrShape'

const LINK = `altersend://join/${'a1'.repeat(32)}`

describe('getQrShape', () => {
  it('leaves room around the code', () => {
    const [left, top, width, height] = getQrShape(LINK).viewBox.split(' ').map(Number)
    expect([left, top]).toEqual([-2, -2])
    expect(width).toBe(height)
  })

  it('draws the three corners as shapes, not as dots', () => {
    const { corners, dots } = getQrShape(LINK)
    expect(corners).toHaveLength(3)
    expect(dots).not.toContain('M0.04 0.5a')
  })
})
