import type { ChunkReader } from '@altersend/drive'

export class BytesReader implements ChunkReader {
  constructor(private readonly bytes: Uint8Array) {}

  size(): Promise<number> {
    return Promise.resolve(this.bytes.length)
  }

  read(offset: number, length: number): Promise<Uint8Array> {
    return Promise.resolve(this.bytes.subarray(offset, offset + length))
  }

  close(): Promise<void> {
    return Promise.resolve()
  }
}
