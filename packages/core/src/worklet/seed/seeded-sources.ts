import type { ChunkWriter } from '@altersend/drive'
import { cipherAt } from '../transfer/crypto/content-cipher'
import { contentKey } from '../transfer/crypto/content-key'
import { DecryptingWriter } from '../transfer/crypto/decrypting-writer'
import type { SeedManifest } from './manifest'

export class SeededSources {
  private readonly manifests = new Map<string, SeedManifest>()

  add(peerKey: string, manifest: SeedManifest): void {
    this.manifests.set(peerKey, manifest)
  }

  has(peerKey: string): boolean {
    return this.manifests.has(peerKey)
  }

  remove(peerKey: string): void {
    this.manifests.delete(peerKey)
  }

  clear(): void {
    this.manifests.clear()
  }

  peerFor(transferId: string): string | null {
    for (const [peerKey, manifest] of this.manifests) {
      if (manifest.transferId === transferId) return peerKey
    }
    return null
  }

  manifest(peerKey: string): SeedManifest | null {
    return this.manifests.get(peerKey) ?? null
  }

  decryptor(
    peerKey: string,
    topicHex: string,
    fileId: string
  ): ((writer: ChunkWriter) => ChunkWriter) | null {
    const manifest = this.manifests.get(peerKey)
    const digests = manifest?.digests.get(fileId)
    if (!manifest || !digests) return null
    const key = contentKey(topicHex, fileId, manifest.salt)
    return (writer) =>
      new DecryptingWriter(writer, (offset, data) => cipherAt(key, offset, data), digests)
  }
}
