import crypto from 'hypercore-crypto'
import sodium from 'sodium-universal'
import b4a from 'b4a'
import { chunkCount, selectChunkSize } from '@altersend/drive'
import { CONTENT_DIGEST_BYTES } from '../transfer/crypto/content-hash'
import { CONTENT_SALT_BYTES } from '../transfer/crypto/content-key'
import { isValidControlMessage } from '../transfer/control-validation'
import { PROTOCOL_VERSION } from '../transfer/protocol'
import type { TransferOffer } from '../transfer/control-channel'

const CONTEXT = b4a.from('altersend/seed-manifest/v1')
const VERSION = 1
const NONCE_BYTES = 12
const TAG_BYTES = 16
const HEADER_BYTES = CONTENT_SALT_BYTES + NONCE_BYTES

export interface SeedManifest {
  transferId: string
  salt: Uint8Array
  expiresAt: number
  offers: TransferOffer[]
  digests: Map<string, Uint8Array>
}

function manifestKey(topicHex: string, salt: Uint8Array): Uint8Array {
  return crypto.hash([CONTEXT, b4a.from(topicHex, 'hex'), salt])
}

export function sealManifest(topicHex: string, manifest: SeedManifest): Uint8Array {
  const body = b4a.from(
    JSON.stringify({
      version: VERSION,
      transferId: manifest.transferId,
      expiresAt: manifest.expiresAt,
      offers: manifest.offers,
      digests: Object.fromEntries(
        [...manifest.digests].map(([id, digests]) => [id, b4a.toString(digests, 'base64')])
      )
    })
  )
  const nonce = crypto.randomBytes(NONCE_BYTES)
  const cipher = b4a.alloc(body.length + TAG_BYTES)
  sodium.crypto_aead_chacha20poly1305_ietf_encrypt(
    cipher,
    body,
    CONTEXT,
    null,
    nonce,
    manifestKey(topicHex, manifest.salt)
  )
  return b4a.concat([manifest.salt, nonce, cipher])
}

function decrypt(topicHex: string, sealed: Uint8Array): Uint8Array | null {
  if (sealed.length <= HEADER_BYTES + TAG_BYTES) return null
  const salt = sealed.subarray(0, CONTENT_SALT_BYTES)
  const cipher = sealed.subarray(HEADER_BYTES)
  const body = b4a.alloc(cipher.length - TAG_BYTES)
  try {
    sodium.crypto_aead_chacha20poly1305_ietf_decrypt(
      body,
      null,
      cipher,
      CONTEXT,
      sealed.subarray(CONTENT_SALT_BYTES, HEADER_BYTES),
      manifestKey(topicHex, salt)
    )
    return body
  } catch {
    return null
  }
}

function readDigests(offers: TransferOffer[], encoded: unknown): Map<string, Uint8Array> | null {
  if (!encoded || typeof encoded !== 'object') return null
  const digests = new Map<string, Uint8Array>()
  for (const offer of offers) {
    if (offer.kind !== 'file') continue
    const value: unknown = (encoded as Record<string, unknown>)[offer.id]
    if (typeof value !== 'string') return null
    const bytes = b4a.from(value, 'base64')
    const chunks = chunkCount(offer.size, selectChunkSize(offer.size))
    if (bytes.length !== chunks * CONTENT_DIGEST_BYTES) return null
    digests.set(offer.id, bytes)
  }
  return digests
}

export function openManifest(topicHex: string, sealed: Uint8Array): SeedManifest | null {
  const body = decrypt(topicHex, sealed)
  if (!body) return null

  let content: Record<string, unknown>
  try {
    content = JSON.parse(b4a.toString(body)) as Record<string, unknown>
  } catch {
    return null
  }

  const { version, transferId, expiresAt, offers: files } = content
  if (version !== VERSION || !Number.isSafeInteger(expiresAt)) return null

  const ready: unknown = {
    type: 'transfer-ready',
    protocolVersion: PROTOCOL_VERSION,
    transferId,
    files
  }
  if (!isValidControlMessage(ready) || ready.type !== 'transfer-ready') return null

  const digests = readDigests(ready.files, content.digests)
  if (!digests) return null

  return {
    transferId: ready.transferId,
    salt: b4a.from(sealed.subarray(0, CONTENT_SALT_BYTES)),
    expiresAt: expiresAt as number,
    offers: ready.files,
    digests
  }
}
