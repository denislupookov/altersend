import b4a from 'b4a'
import type { ChunkWriter } from '@altersend/drive'

export class BytesWriter implements ChunkWriter {
  bytes: Uint8Array = b4a.alloc(0)

  allocate(size: number): Promise<void> {
    this.bytes = b4a.alloc(size)
    return Promise.resolve()
  }

  write(offset: number, data: Uint8Array): Promise<void> {
    this.bytes.set(data, offset)
    return Promise.resolve()
  }

  finalize(): Promise<string> {
    return Promise.resolve('memory')
  }

  abort(): Promise<void> {
    return Promise.resolve()
  }
}
