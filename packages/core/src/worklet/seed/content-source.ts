import fs from 'bare-fs'
import b4a from 'b4a'
import { DiskReader, chunkRange, selectChunkSize } from '@altersend/drive'
import { EncryptingReader } from '../transfer/crypto/encrypting-reader'
import { getFileName } from '../transfer/utils'
import type { HeldFile } from './held-upload'
import { SourceChangedError } from './source-changed-error'

export class ContentSource {
  private readonly digests = new Map<number, Uint8Array>()

  constructor(
    readonly file: HeldFile,
    private readonly key: Uint8Array
  ) {}

  open(): EncryptingReader {
    return new EncryptingReader(new DiskReader(this.file.path), this.key, this.digests)
  }

  async verify(): Promise<void> {
    const { path, size, modifiedAt } = this.file
    const stats = await fs.promises.stat(path).catch(() => null)
    if (!stats || stats.size !== size || stats.mtimeMs !== modifiedAt) {
      throw new SourceChangedError(getFileName(path))
    }
  }

  async chunkDigests(throwIfStopped: () => void): Promise<Uint8Array> {
    const { size } = this.file
    const chunkSize = selectChunkSize(size)
    const reader = this.open()
    const joined: Uint8Array[] = []
    try {
      for (let index = 0; index * chunkSize < size; index++) {
        const { offset, length } = chunkRange(index, size, chunkSize)
        if (!this.digests.has(offset)) {
          throwIfStopped()
          await reader.read(offset, length)
        }
        joined.push(this.digests.get(offset)!)
      }
    } finally {
      await reader.close()
    }
    return b4a.concat(joined)
  }
}
