import { createCipheriv } from 'bare-crypto'
import type BareBuffer from 'bare-buffer'
import b4a from 'b4a'
import { counterBlock } from './counter-block'

const ALGORITHM = 'aes-256-ctr'

const asBuffer = (value: unknown): BareBuffer => value as BareBuffer

export function cipherAt(key: Uint8Array, offset: number, data: Uint8Array): Uint8Array {
  const cipher = createCipheriv(ALGORITHM, asBuffer(key), asBuffer(counterBlock(offset)))
  const out = asBuffer(cipher.update(asBuffer(data)))
  const tail = asBuffer(cipher.final())

  return tail.byteLength === 0 ? out : b4a.concat([out, tail])
}
