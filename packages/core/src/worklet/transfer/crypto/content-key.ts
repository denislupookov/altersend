import crypto from 'hypercore-crypto'
import b4a from 'b4a'

const CONTEXT = b4a.from('altersend/content/v1')

export const CONTENT_SALT_BYTES = 32

export function newContentSalt(): Uint8Array {
  return crypto.randomBytes(CONTENT_SALT_BYTES)
}

export function contentKey(topicHex: string, fileId: string, salt: Uint8Array): Uint8Array {
  if (salt.length !== CONTENT_SALT_BYTES) {
    throw new Error(`content salt must be ${CONTENT_SALT_BYTES} bytes, got ${salt.length}`)
  }

  return crypto.hash([CONTEXT, b4a.from(topicHex, 'hex'), salt, b4a.from(fileId)])
}
