import b4a from 'b4a'
import { IntegrityError, selectChunkSize, type ChunkWriter } from '@altersend/drive'
import { CONTENT_DIGEST_BYTES, chunkDigest } from './content-hash'

type Decrypt = (offset: number, data: Uint8Array) => Uint8Array | Promise<Uint8Array>

export class DecryptingWriter implements ChunkWriter {
  private chunkSize = 0

  constructor(
    private readonly inner: ChunkWriter,
    private readonly decrypt: Decrypt,
    private readonly digests: Uint8Array
  ) {}

  allocate(size: number): Promise<void> {
    this.chunkSize = selectChunkSize(size)
    return this.inner.allocate(size)
  }

  async write(offset: number, data: Uint8Array): Promise<void> {
    const start = (offset / this.chunkSize) * CONTENT_DIGEST_BYTES
    const expected = this.digests.subarray(start, start + CONTENT_DIGEST_BYTES)
    if (!b4a.equals(expected, chunkDigest(data))) {
      throw new IntegrityError(`Chunk at ${offset} does not match what the sender shared`)
    }
    await this.inner.write(offset, await this.decrypt(offset, data))
  }

  finalize(): Promise<string> {
    return this.inner.finalize()
  }

  abort(): Promise<void> {
    return this.inner.abort()
  }
}
