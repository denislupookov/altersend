import type { ChunkReader } from '@altersend/drive'
import { cipherAt } from './content-cipher'
import { chunkDigest } from './content-hash'

export class EncryptingReader implements ChunkReader {
  constructor(
    private readonly inner: ChunkReader,
    private readonly key: Uint8Array,
    private readonly digests: Map<number, Uint8Array>
  ) {}

  size(): Promise<number> {
    return this.inner.size()
  }

  async read(offset: number, length: number): Promise<Uint8Array> {
    const encrypted = cipherAt(this.key, offset, await this.inner.read(offset, length))
    this.digests.set(offset, chunkDigest(encrypted))
    return encrypted
  }

  close(): Promise<void> {
    return this.inner.close()
  }
}
