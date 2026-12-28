import {
  contentKey,
  DecryptingWriter,
  fetchManifest,
  MANIFEST_BLOB_ID,
  type SeedManifest
} from '@altersend/core/seeded'
import { createDecrypt } from './crypto/contentCipher'
import type { SeededSource } from './fileDownload'
import type { PeerProtocol } from './peerProtocol'

export function openSeededShare(
  proto: PeerProtocol,
  topicHex: string,
  manifestSize: unknown
): Promise<SeedManifest | null> {
  if (
    typeof manifestSize !== 'number' ||
    !Number.isSafeInteger(manifestSize) ||
    manifestSize <= 0
  ) {
    return Promise.resolve(null)
  }
  return fetchManifest(topicHex, manifestSize, proto.driveSession(MANIFEST_BLOB_ID), (blobId) =>
    proto.sendControl({ type: 'seeded-fetch', blobId })
  )
}

export function seededSource(topicHex: string, manifest: SeedManifest): SeededSource {
  return {
    openWriter: async (offer, sink) => {
      const digests = manifest.digests.get(offer.id)
      if (!digests) throw new Error(`${offer.name} is not in this share`)
      const decrypt = await createDecrypt(contentKey(topicHex, offer.id, manifest.salt))
      return new DecryptingWriter(sink, decrypt, digests)
    }
  }
}
