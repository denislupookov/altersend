const BLOCK_BYTES = 16

const IV_BYTES = 16

export function counterBlock(offset: number): Uint8Array {
  if (offset % BLOCK_BYTES !== 0) {
    throw new Error(`content cipher needs a ${BLOCK_BYTES}-byte aligned offset, got ${offset}`)
  }

  const iv = new Uint8Array(IV_BYTES)
  const counter = offset / BLOCK_BYTES
  const view = new DataView(iv.buffer)
  view.setUint32(8, Math.floor(counter / 2 ** 32))
  view.setUint32(12, counter >>> 0)
  return iv
}
