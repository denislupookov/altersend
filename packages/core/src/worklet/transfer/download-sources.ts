import type { TransferRole } from '../rpc/events'
import type { DownloadFileRequest } from '../rpc/protocol'
import { fetchManifest } from '../seed/fetch-manifest'
import { MANIFEST_BLOB_ID } from '../seed/protocol'
import { SeededSources } from '../seed/seeded-sources'
import type { SeededShare, TransferReady } from './control-channel'
import { PeerLostError } from './peer-lost-error'
import type { DrivePath } from './receiver'
import type { PeerSession } from './swarm'

export interface DownloadSourcesDeps {
  role: () => TransferRole | null
  currentTopic: () => string | null
  getSession: (peerKey: string) => PeerSession | null
  emitOffer: (offer: TransferReady) => void
}

export class DownloadSources {
  private readonly deps: DownloadSourcesDeps
  private readonly senders = new Map<string, string>()
  private readonly seeders = new Set<string>()
  private readonly seeded = new SeededSources()
  private readonly peerByFile = new Map<string, string>()

  constructor(deps: DownloadSourcesDeps) {
    this.deps = deps
  }

  get seederCount(): number {
    return this.seeders.size
  }

  addSeeder(peerKey: string): void {
    this.seeders.add(peerKey)
  }

  addSender(transferId: string, peerKey: string): void {
    this.senders.set(transferId, peerKey)
  }

  async openSeededShare(message: SeededShare, session: PeerSession): Promise<void> {
    const { peerKey, drive, controlChannel } = session
    if (this.deps.role() !== 'receiver' || this.seeders.has(peerKey)) return
    this.seeders.add(peerKey)

    const topic = this.deps.currentTopic()
    if (!topic || !drive) return
    if (!(await drive.supported)) return

    const manifest = await fetchManifest(
      topic,
      message.manifestSize,
      drive.session(MANIFEST_BLOB_ID),
      (blobId) => controlChannel.send({ type: 'seeded-fetch', blobId })
    )
    if (this.deps.currentTopic() !== topic || this.deps.getSession(peerKey) !== session) return
    if (!manifest) {
      console.warn('[seed] ignoring a seeded share that this code does not open')
      return
    }

    this.seeded.add(peerKey, manifest)
    if (!this.liveSender(manifest.transferId)) this.offerFromSeeder(peerKey)
  }

  async driveFor(file: DownloadFileRequest): Promise<DrivePath> {
    const live = this.liveSender(file.transferId)
    const peerKey = live ?? this.seeded.peerFor(file.transferId)
    const drive = peerKey ? this.deps.getSession(peerKey)?.drive : null
    if (!peerKey || !drive) throw new PeerLostError()
    if (!(await drive.supported.catch(() => false))) {
      throw new Error('Sender is running an older version of AlterSend and needs to update')
    }

    this.peerByFile.set(file.fileId, peerKey)
    if (live) return { peerKey, channel: drive.session(file.fileId) }

    const topic = this.deps.currentTopic()
    const wrapWriter = topic && this.seeded.decryptor(peerKey, topic, file.fileId)
    if (!wrapWriter) throw new PeerLostError()
    return { peerKey, channel: drive.session(file.fileId), wrapWriter }
  }

  seederOf(fileId: string): string | null {
    const peerKey = this.peerByFile.get(fileId)
    return peerKey !== undefined && this.seeded.has(peerKey) ? peerKey : null
  }

  fallBackToSeeder(goneKey: string): boolean {
    let found = false
    for (const [transferId, peerKey] of this.senders) {
      if (peerKey !== goneKey) continue
      this.senders.delete(transferId)
      const seeder = this.seeded.peerFor(transferId)
      if (!seeder) continue
      this.offerFromSeeder(seeder)
      found = true
    }
    return found
  }

  removeSeeder(peerKey: string): boolean {
    this.seeded.remove(peerKey)
    return this.seeders.delete(peerKey)
  }

  clearSeeders(): void {
    this.seeded.clear()
    this.seeders.clear()
  }

  clear(): void {
    this.clearSeeders()
    this.senders.clear()
    this.peerByFile.clear()
  }

  private liveSender(transferId: string): string | null {
    const peerKey = this.senders.get(transferId)
    return peerKey && this.deps.getSession(peerKey) ? peerKey : null
  }

  private offerFromSeeder(peerKey: string): void {
    const manifest = this.seeded.manifest(peerKey)
    if (!manifest) return
    this.deps.emitOffer({
      type: 'transfer-ready',
      transferId: manifest.transferId,
      files: manifest.offers,
      expiresAt: manifest.expiresAt,
      peer: peerKey
    })
  }
}
