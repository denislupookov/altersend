import { afterEach, describe, expect, it, vi } from 'vitest'
import * as manifests from '../seed/fetch-manifest'
import type { SeedManifest } from '../seed/manifest'
import type { TransferReady } from './control-channel'
import { DownloadSources } from './download-sources'
import { PeerLostError } from './peer-lost-error'
import type { PeerSession } from './swarm'

const TOPIC = 'ab'.repeat(32)
const FILE = { transferId: 't', fileId: 'f', path: '/a.txt', name: 'a.txt', size: 1 }

function manifest(digests: [string, Uint8Array][]): SeedManifest {
  return {
    transferId: 't',
    salt: new Uint8Array(32),
    expiresAt: 1,
    offers: [{ id: 'f', transferId: 't', name: 'a.txt', path: '/a.txt', size: 1, kind: 'file' }],
    digests: new Map(digests)
  }
}

function session(peerKey: string): PeerSession {
  const drive = { supported: Promise.resolve(true), session: () => ({}) }
  return { peerKey, drive, controlChannel: { send: () => {} } } as unknown as PeerSession
}

function setup() {
  const sessions = new Map<string, PeerSession>()
  const offers: TransferReady[] = []
  const sources = new DownloadSources({
    role: () => 'receiver',
    currentTopic: () => TOPIC,
    getSession: (peerKey) => sessions.get(peerKey) ?? null,
    emitOffer: (offer) => offers.push(offer)
  })
  const connect = (peerKey: string) => {
    const connected = session(peerKey)
    sessions.set(peerKey, connected)
    return connected
  }
  const addSeeder = (content: SeedManifest | null) => {
    vi.spyOn(manifests, 'fetchManifest').mockResolvedValue(content)
    const share = { type: 'seeded-share', manifestSize: 1, expiresAt: 1 } as const
    return sources.openSeededShare({ ...share }, connect('seeder'))
  }
  return { sources, sessions, offers, connect, addSeeder }
}

const DIGESTS: [string, Uint8Array][] = [['f', new Uint8Array(32)]]

describe('DownloadSources', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('takes a file from the sender while the sender is there', async () => {
    const { sources, connect, addSeeder } = setup()
    connect('sender')
    sources.addSender('t', 'sender')
    await addSeeder(manifest(DIGESTS))
    expect((await sources.driveFor(FILE)).peerKey).toBe('sender')
    expect(sources.seederOf('f')).toBeNull()
  })

  it('decrypts a file that comes from the seeder', async () => {
    const { sources, addSeeder } = setup()
    await addSeeder(manifest(DIGESTS))
    const drive = await sources.driveFor(FILE)
    expect(drive.peerKey).toBe('seeder')
    expect(drive.wrapWriter).toBeTypeOf('function')
    expect(sources.seederOf('f')).toBe('seeder')
  })

  it('never takes a file from the seeder that it could not decrypt and check', async () => {
    const { sources, addSeeder } = setup()
    await addSeeder(manifest([]))
    await expect(sources.driveFor(FILE)).rejects.toBeInstanceOf(PeerLostError)
  })

  it('offers the files again from the seeder when the sender goes', async () => {
    const { sources, sessions, offers, connect, addSeeder } = setup()
    connect('sender')
    sources.addSender('t', 'sender')
    await addSeeder(manifest(DIGESTS))
    expect(offers).toEqual([])

    sessions.delete('sender')
    expect(sources.fallBackToSeeder('sender')).toBe(true)
    expect(offers.map(({ peer }) => peer)).toEqual(['seeder'])
  })

  it('has nothing left after the session ends', async () => {
    const { sources, addSeeder } = setup()
    await addSeeder(manifest(DIGESTS))
    sources.clear()
    expect(sources.seederCount).toBe(0)
    await expect(sources.driveFor(FILE)).rejects.toBeInstanceOf(PeerLostError)
  })
})
