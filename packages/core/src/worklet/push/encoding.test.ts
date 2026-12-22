import { describe, it, expect } from 'vitest'
import b4a from 'b4a'
import c from 'compact-encoding'
import { forwardPushRequestEncoding, pushPayloadEncoding } from './encoding'

const discoveryKey = b4a.alloc(32, 0xab)
const payload = b4a.from('0102030405', 'hex')

const BLIND_PUSH_FORWARD_REQUEST =
  '280105010203040520abababababababababababababababababababababababababababababababab00'
const BLIND_PUSH_PAYLOAD =
  '0105010203040520abababababababababababababababababababababababababababababababab'

describe('push encodings', () => {
  it('encodes forward-push requests byte-for-byte like blind-push', () => {
    const encoded = c.encode(forwardPushRequestEncoding, {
      payload: { version: 1, payload, discoveryKey }
    })
    expect(b4a.toString(encoded, 'hex')).toBe(BLIND_PUSH_FORWARD_REQUEST)
  })

  it('decodes the payload the gateway forwards to the device', () => {
    const decoded = c.decode(pushPayloadEncoding, b4a.from(BLIND_PUSH_PAYLOAD, 'hex'))
    expect(decoded.version).toBe(1)
    expect(b4a.equals(decoded.payload, payload)).toBe(true)
    expect(b4a.equals(decoded.discoveryKey, discoveryKey)).toBe(true)
  })

  it('rejects payloads with missing fields', () => {
    expect(() => c.decode(pushPayloadEncoding, b4a.from('010000', 'hex'))).toThrow()
  })
})
