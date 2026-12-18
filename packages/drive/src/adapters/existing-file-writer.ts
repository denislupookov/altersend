import fs from '#fs'
import type { FileHandle } from 'node:fs/promises'
import type { ChunkWriter } from '../engine/types'
import { IntegrityError } from '../engine/errors'
import { readRange } from './read-range'

/** Read-only: lets a receiver keep an existing file that verifies instead of downloading a copy. */
export class ExistingFileWriter implements ChunkWriter {
  private readonly path: string
  private handle: FileHandle | null = null

  constructor(path: string) {
    this.path = path
  }

  async allocate(size: number): Promise<void> {
    const actual = (await fs.stat(this.path)).size
    if (actual !== size) {
      throw new IntegrityError(`Existing file is ${actual} bytes, sender has ${size}`)
    }
    this.handle = await fs.open(this.path, 'r')
  }

  async write(): Promise<void> {
    throw new Error('ExistingFileWriter never writes: the existing file did not verify')
  }

  async read(offset: number, length: number): Promise<Uint8Array> {
    if (!this.handle) throw new Error('ExistingFileWriter.read before allocate')
    return readRange(this.handle, offset, length)
  }

  async finalize(): Promise<string> {
    await this.close()
    return this.path
  }

  async abort(): Promise<void> {
    await this.close()
  }

  private async close(): Promise<void> {
    if (!this.handle) return
    const handle = this.handle
    this.handle = null
    await handle.close()
  }
}
