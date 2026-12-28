import { ReceiverSession, type ChunkWriter } from '@altersend/drive'
import { createSink, type WebSink } from './storage'
import type { FileOffer, PeerProtocol } from './peerProtocol'
import type { DownloadHandlers } from './types'

export interface FileTransfer {
  sink: WebSink
  receiver?: { cancel: (reason?: string) => void }
  paused: boolean
}

export interface SeededSource {
  openWriter: (offer: FileOffer, sink: ChunkWriter) => Promise<ChunkWriter>
}

const fileRef = (offer: FileOffer) => ({
  transferId: offer.transferId,
  fileId: offer.id,
  fileName: offer.name
})

export async function downloadOffer(
  proto: PeerProtocol,
  transfers: Map<string, FileTransfer>,
  offer: FileOffer,
  handlers: DownloadHandlers,
  toOpfs: boolean,
  seeded: SeededSource | null = null
): Promise<void> {
  const state: FileTransfer = {
    sink: await createSink({ id: offer.id, name: offer.name }, toOpfs),
    paused: false
  }
  const writer = seeded ? await seeded.openWriter(offer, state.sink) : state.sink
  const report = (message: { type: string; [key: string]: unknown }) => {
    if (!seeded) proto.sendControl({ ...message, ...fileRef(offer) })
  }

  return new Promise<void>((resolve, reject) => {
    transfers.set(offer.id, state)

    const channel = proto.driveSession(offer.id)

    const receiver = new ReceiverSession(writer, channel, {
      transferId: offer.id,
      expectedSize: offer.size,
      onProgress: (received, total) => {
        handlers.onProgress?.(received, total)
        report({ type: 'download-progress', bytesTransferred: received, totalBytes: total })
      }
    })
    state.receiver = receiver

    if (seeded) proto.sendControl({ type: 'seeded-fetch', blobId: offer.id })
    report({ type: 'download-request', path: offer.name, totalBytes: offer.size })

    receiver
      .receive()
      .then(async () => {
        let file: File | null = null
        if (toOpfs) file = await state.sink.getFile(offer.name)
        else await state.sink.save(offer.name)
        report({ type: 'download-complete', savedTo: offer.name })
        handlers.onDone?.(offer.name, offer.size, file)
        transfers.delete(offer.id)
        channel.close()
        resolve()
      })
      .catch((err: Error) => {
        channel.close()
        transfers.delete(offer.id)
        if (state.paused) {
          resolve()
          return
        }
        report({ type: 'download-failed', message: err.message })
        handlers.onError?.(err.message)
        reject(err)
      })
  })
}
