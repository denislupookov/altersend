import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const FOLDER = new URL('./locales/zh-TW/', import.meta.url)
const HAN = /\p{Script=Han}/gu

function traditionalCharacters(): Set<string> {
  const decoder = new TextDecoder('big5')
  const found = new Set<string>()
  for (let lead = 0xa4; lead <= 0xf9; lead++) {
    for (let trail = 0x40; trail <= 0xfe; trail++) {
      found.add(decoder.decode(new Uint8Array([lead, trail])))
    }
  }
  return found
}

describe('Traditional Chinese', () => {
  it('uses no simplified characters', () => {
    const traditional = traditionalCharacters()
    const simplified = readdirSync(FOLDER).flatMap((file) =>
      readFileSync(new URL(file, FOLDER), 'utf8')
        .split('\n')
        .filter((line) => (line.match(HAN) ?? []).some((char) => !traditional.has(char)))
    )
    expect(simplified).toEqual([])
  })
})
