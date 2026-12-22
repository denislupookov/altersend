import { describe, expect, it } from 'vitest'
import { decodePushPayload } from './pushPayload'

const hexToBase64 = (hex: string): string =>
  btoa(String.fromCharCode(...hex.match(/../g)!.map((pair) => parseInt(pair, 16))))

const BLIND_PUSH_PAYLOAD =
  '0105010203040520abababababababababababababababababababababababababababababababab'

const CORE_PAYLOAD =
  'Af0BAYECfEJynBD857Lees/dw65K4WEkxSuDKmOU4OfOFKuWITyW06jYDAEekhyaRpUfKQpugT++lCZJ+DikLXp+3LMCGdBIokjE3ekTpZTsGmo52AEx2Blk0UTGSNqYYSFT6SiIEpzX2oaQuuSheE9rvEysLt6adYxpfQD1i2quE2Q9w1MrWS+SMNCBtqWxI0RpkwKmgeeE+UP46QyZ1KnM2bNYriZs1GY5V4Ie3v9rNrs+3t0OIYv/7Dl2uX8znxZcivtTxfOTbYnIwlKMnWd89s0tHr/6Q1S9WUad2lhNkdvt9gwUE8ZPurkVNHq5vr97xDK6mDeevC6gOU+GXDSX1Ey3IFDzJW05qO3GHfc+EwwlexKEWN5nZO8Xu/6maPvYR27Z'
const CORE_TOPIC = '50f3256d39a8edc61df73e130c257b128458de6764ef17bbfea668fbd8476ed9'

describe('decodePushPayload', () => {
  it('reads the topic and sealed bytes the gateway forwards', () => {
    expect(decodePushPayload(hexToBase64(BLIND_PUSH_PAYLOAD))).toEqual({
      topic: 'ab'.repeat(32),
      sealed: hexToBase64('0102030405')
    })
  })

  it('reads a real sealed invite whose length needs a two-byte prefix', () => {
    const decoded = decodePushPayload(CORE_PAYLOAD)
    expect(decoded?.topic).toBe(CORE_TOPIC)
    expect(atob(decoded!.sealed).length).toBeGreaterThan(252)
  })

  it('rejects garbage', () => {
    expect(decodePushPayload('AAAA')).toBeNull()
    expect(decodePushPayload('not base64!')).toBeNull()
  })
})
