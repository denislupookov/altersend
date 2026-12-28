import crypto from 'hypercore-crypto'
import b4a from 'b4a'

const CHUNK_CONTEXT = b4a.from('altersend/content-chunk/v1')

export const CONTENT_DIGEST_BYTES = 32

export function chunkDigest(data: Uint8Array): Uint8Array {
  return crypto.hash([CHUNK_CONTEXT, data])
}
