import c, { type Encoding } from 'compact-encoding'

export const PUSH_PAYLOAD_VERSION = 1

const APP_ID_FLAG = 1

export interface PushPayload {
  version: number
  payload: Uint8Array
  discoveryKey: Uint8Array
}

export interface ForwardPushRequest {
  payload: PushPayload
}

export const pushPayloadEncoding: Encoding<PushPayload> = {
  preencode(state, m) {
    c.uint.preencode(state, m.version)
    c.buffer.preencode(state, m.payload)
    c.buffer.preencode(state, m.discoveryKey)
  },
  encode(state, m) {
    c.uint.encode(state, m.version)
    c.buffer.encode(state, m.payload)
    c.buffer.encode(state, m.discoveryKey)
  },
  decode(state) {
    const version = c.uint.decode(state)
    const payload = c.buffer.decode(state)
    const discoveryKey = c.buffer.decode(state)
    if (!payload || !discoveryKey) throw new Error('push payload is missing fields')
    return { version, payload, discoveryKey }
  }
}

const framedPushPayload = c.frame(pushPayloadEncoding)

export const forwardPushRequestEncoding: Encoding<ForwardPushRequest> = {
  preencode(state, m) {
    framedPushPayload.preencode(state, m.payload)
    c.uint.preencode(state, 0)
  },
  encode(state, m) {
    framedPushPayload.encode(state, m.payload)
    c.uint.encode(state, 0)
  },
  decode(state) {
    const payload = framedPushPayload.decode(state)
    const flags = c.uint.decode(state)
    if (flags & APP_ID_FLAG) c.string.decode(state)
    return { payload }
  }
}
