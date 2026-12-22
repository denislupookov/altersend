import b4a from 'b4a'
import sodium from 'sodium-universal'
import type { DeviceInvite } from '../transfer/control-channel'
import { isValidControlMessage } from '../transfer/control-validation'
import { PROTOCOL_VERSION } from '../transfer/protocol'

const NONCE_BYTES = sodium.crypto_aead_chacha20poly1305_ietf_NPUBBYTES
const MAC_BYTES = sodium.crypto_aead_chacha20poly1305_ietf_ABYTES

export interface SealedInvite {
  invite: DeviceInvite
  sentAt: number
}

export function sealInvite(key: Uint8Array, invite: DeviceInvite, sentAt: number): Uint8Array {
  const message = b4a.from(
    JSON.stringify({ ...invite, protocolVersion: PROTOCOL_VERSION, sentAt }),
    'utf8'
  )
  const nonce = b4a.alloc(NONCE_BYTES)
  sodium.randombytes_buf(nonce)
  const cipher = b4a.alloc(message.byteLength + MAC_BYTES)
  sodium.crypto_aead_chacha20poly1305_ietf_encrypt(cipher, message, null, null, nonce, key)
  return b4a.concat([nonce, cipher])
}

export function unsealInvite(key: Uint8Array, sealed: Uint8Array): SealedInvite | null {
  if (sealed.byteLength <= NONCE_BYTES + MAC_BYTES) return null
  const nonce = sealed.subarray(0, NONCE_BYTES)
  const cipher = sealed.subarray(NONCE_BYTES)
  const message = b4a.alloc(cipher.byteLength - MAC_BYTES)
  if (!decrypt(message, cipher, nonce, key)) return null
  return parseSealedInvite(message)
}

function decrypt(
  message: Uint8Array,
  cipher: Uint8Array,
  nonce: Uint8Array,
  key: Uint8Array
): boolean {
  try {
    sodium.crypto_aead_chacha20poly1305_ietf_decrypt(message, null, cipher, null, nonce, key)
    return true
  } catch {
    return false
  }
}

function parseSealedInvite(message: Uint8Array): SealedInvite | null {
  try {
    const parsed: unknown = JSON.parse(b4a.toString(message, 'utf8'))
    if (!isValidControlMessage(parsed) || parsed.type !== 'invite') return null
    const { sentAt } = parsed as { sentAt?: unknown }
    if (typeof sentAt !== 'number' || !Number.isFinite(sentAt)) return null
    return { invite: toInvite(parsed), sentAt }
  } catch {
    return null
  }
}

function toInvite(message: DeviceInvite): DeviceInvite {
  return {
    type: 'invite',
    displayName: message.displayName,
    deviceType: message.deviceType,
    topic: message.topic,
    ...(message.fileCount !== undefined ? { fileCount: message.fileCount } : {}),
    ...(message.textCount !== undefined ? { textCount: message.textCount } : {}),
    ...(message.totalSize !== undefined ? { totalSize: message.totalSize } : {})
  }
}
