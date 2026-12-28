import { ReceiverSession, type DriveChannel } from '@altersend/drive'
import { BytesWriter } from './bytes-writer'
import { openManifest, type SeedManifest } from './manifest'
import { MANIFEST_BLOB_ID, MAX_MANIFEST_BYTES } from './protocol'

export async function fetchManifest(
  topicHex: string,
  size: number,
  channel: DriveChannel,
  request: (blobId: string) => void
): Promise<SeedManifest | null> {
  if (size > MAX_MANIFEST_BYTES) return null
  const writer = new BytesWriter()
  try {
    const received = new ReceiverSession(writer, channel, {
      transferId: MANIFEST_BLOB_ID,
      expectedSize: size
    }).receive()
    request(MANIFEST_BLOB_ID)
    await received
  } finally {
    channel.close()
  }
  return openManifest(topicHex, writer.bytes)
}
