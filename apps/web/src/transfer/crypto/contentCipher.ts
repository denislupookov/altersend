import { counterBlock } from '@altersend/core/seeded'

const COUNTER_BITS = 64

export type Decrypt = (offset: number, data: Uint8Array) => Promise<Uint8Array>

export async function createDecrypt(keyBytes: Uint8Array): Promise<Decrypt> {
  const key = await crypto.subtle.importKey('raw', new Uint8Array(keyBytes), 'AES-CTR', false, [
    'decrypt'
  ])
  return async (offset, data) =>
    new Uint8Array(
      await crypto.subtle.decrypt(
        {
          name: 'AES-CTR',
          counter: counterBlock(offset) as BufferSource,
          length: COUNTER_BITS
        },
        key,
        data as BufferSource
      )
    )
}
