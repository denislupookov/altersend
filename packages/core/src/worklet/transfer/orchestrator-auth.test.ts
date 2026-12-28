import { afterEach, describe, expect, it, vi } from 'vitest'
import { addServingKey, configureSeeder } from '../seed/config'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import b4a from 'b4a'
import crypto from 'hypercore-crypto'
import { SenderSession } from '@altersend/drive'
import SecretStream from '@hyperswarm/secret-stream'
import { Duplex } from 'streamx'
import type { PeerSocket } from 'hyperswarm'
import { PeerControlChannel, type PeerControlMessage } from './control-channel'
import type { PeerSession, TransferSwarmCallbacks } from './swarm'
import { TransferOrchestrator } from './orchestrator'
import { PeerDrive } from './drive'
import { contentKey, newContentSalt } from './crypto/content-key'
import { cipherAt } from './crypto/content-cipher'
import { chunkDigest } from './crypto/content-hash'
import { BytesReader } from '../seed/bytes-reader'
import { SeedClient } from '../seed/seed-client'
import { sealManifest } from '../seed/manifest'
import { legacyTopicProof } from './topic-auth'

interface FakeSwarm {
  callbacks: TransferSwarmCallbacks
  add: (session: PeerSession) => void
  remove: (session: PeerSession) => void
  lookAgain: ReturnType<typeof vi.fn<() => void>>
}

const { swarms } = vi.hoisted(() => ({ swarms: [] as FakeSwarm[] }))

vi.mock('./swarm', () => ({
  TransferSwarm: vi.fn(function (callbacks: TransferSwarmCallbacks) {
    const sessions = new Map<string, PeerSession>()
    const fake = {
      callbacks,
      add: (session: PeerSession) => sessions.set(session.peerKey, session),
      remove: (session: PeerSession) => sessions.delete(session.peerKey),
      get sessions() {
        return [...sessions.values()]
      },
      get peerCount() {
        return sessions.size
      },
      generateKey: () => b4a.toString(crypto.randomBytes(32), 'hex'),
      join: async () => {},
      lookAgain: vi.fn(),
      getSession: (peerKey: string) => sessions.get(peerKey) ?? null,
      sendTo: (peerKey: string, message: PeerControlMessage) =>
        sessions.get(peerKey)?.controlChannel.send(message),
      broadcast: (message: PeerControlMessage) => {
        for (const session of sessions.values()) session.controlChannel.send(message)
      },
      getHandshakeHash: (peerKey: string) => sessions.get(peerKey)?.handshakeHash ?? null,
      endSession: async () => {},
      suspendTransport: async () => {},
      destroy: async () => {}
    }
    swarms.push(fake)
    return fake
  })
}))

vi.mock('../peers/discovery', () => ({
  DiscoveryCoordinator: vi.fn(function () {
    return {
      start: async () => {},
      stop: async () => {},
      refresh: async () => {},
      cancelWaiters: () => {},
      forget: () => {}
    }
  })
}))

type KeyPair = { publicKey: Uint8Array; secretKey: Uint8Array }

interface Party {
  orchestrator: TransferOrchestrator
  swarm: FakeSwarm
  keyPair: KeyPair
  events: unknown[]
}

const roots: string[] = []

afterEach(async () => {
  swarms.length = 0
  vi.restoreAllMocks()
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function createParty(): Promise<Party> {
  const root = await mkdtemp(join(tmpdir(), 'altersend-auth-'))
  roots.push(root)
  const events: unknown[] = []
  const swarmIndex = swarms.length
  const orchestrator = new TransferOrchestrator((event) => events.push(event), root)
  return { orchestrator, swarm: swarms[swarmIndex], keyPair: crypto.keyPair(), events }
}

async function link(initiator: KeyPair, responder: KeyPair): Promise<[SecretStream, SecretStream]> {
  const a: Duplex = new Duplex({
    write(data: Uint8Array, cb: () => void) {
      b.push(data)
      cb()
    }
  })
  const b: Duplex = new Duplex({
    write(data: Uint8Array, cb: () => void) {
      a.push(data)
      cb()
    }
  })
  const left = new SecretStream(true, a, { keyPair: initiator })
  const right = new SecretStream(false, b, { keyPair: responder })
  await Promise.all([left.opened, right.opened])
  return [left, right]
}

function attach(party: Party, socket: SecretStream): void {
  const peerKey = b4a.toString(socket.remotePublicKey, 'hex')
  let session: PeerSession | null = null
  const controlChannel = PeerControlChannel.create(socket as unknown as PeerSocket, (message) => {
    if (session) party.swarm.callbacks.onControlMessage(message, session)
  })
  if (!controlChannel) throw new Error('control channel failed to open')
  session = {
    socket: socket as unknown as PeerSocket,
    peerKey,
    controlChannel,
    handshakeHash: socket.handshakeHash,
    drive: PeerDrive.create(socket as unknown as PeerSocket)
  }
  const attached = session
  party.swarm.add(attached)
  party.swarm.callbacks.onPeerConnected(attached)
  socket.on('close', () => {
    party.swarm.remove(attached)
    party.swarm.callbacks.onPeerDisconnected(peerKey, 0)
  })
}

async function connect(a: Party, b: Party): Promise<void> {
  const [left, right] = await link(a.keyPair, b.keyPair)
  attach(a, left)
  attach(b, right)
}

function hex(key: Uint8Array): string {
  return b4a.toString(key, 'hex')
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 200))

async function startSession(): Promise<{
  sender: Party
  receiver: Party
  topic: string
}> {
  const sender = await createParty()
  const receiver = await createParty()
  const { topic } = await sender.orchestrator.host()
  await sender.orchestrator.shareFiles([{ path: '', kind: 'text', content: 'secret note' }])
  await receiver.orchestrator.join(topic)
  return { sender, receiver, topic }
}

function transferReadyFrom(party: Party, peer: KeyPair): unknown {
  return party.events.find(
    (e) =>
      (e as { type?: string; peer?: string }).type === 'transfer-ready' &&
      (e as { peer?: string }).peer === hex(peer.publicKey)
  )
}

describe('TransferOrchestrator topic auth', () => {
  it('delivers offers between a sender and receiver that both hold the code', async () => {
    const { sender, receiver } = await startSession()
    await connect(receiver, sender)

    await vi.waitFor(() => expect(transferReadyFrom(receiver, sender.keyPair)).toBeTruthy())
  })

  it('still releases offers to an old receiver that answers with the legacy proof', async () => {
    const sender = await createParty()
    const { topic } = await sender.orchestrator.host()
    await sender.orchestrator.shareFiles([{ path: '', kind: 'text', content: 'secret note' }])
    const [socket, senderSide] = await link(crypto.keyPair(), sender.keyPair)

    const received: PeerControlMessage[] = []
    let channel: PeerControlChannel | null = null
    channel = PeerControlChannel.create(socket as unknown as PeerSocket, (message) => {
      received.push(message)
      if (message.type === 'challenge') {
        channel?.send({ type: 'auth', proof: legacyTopicProof(topic, message.nonce) })
      }
    })
    attach(sender, senderSide)

    await vi.waitFor(() => expect(received.some((m) => m.type === 'transfer-ready')).toBe(true))
  })

  it.each([
    ['as-is', (message: PeerControlMessage) => message],
    [
      'with the auth version stripped',
      (message: PeerControlMessage) => ({ ...message, authVersion: undefined })
    ]
  ])('does not let a discovery-key-only peer relay proofs %s', async (_, rewrite) => {
    const { sender, receiver } = await startSession()
    const attacker = crypto.keyPair()
    const [toSenderSocket, senderSide] = await link(attacker, sender.keyPair)
    const [toReceiverSocket, receiverSide] = await link(attacker, receiver.keyPair)

    const fromSender: PeerControlMessage[] = []
    let toSender: PeerControlChannel | null = null
    let toReceiver: PeerControlChannel | null = null
    const relay = (message: PeerControlMessage, target: PeerControlChannel | null) => {
      if (message.type === 'challenge' || message.type === 'auth') target?.send(rewrite(message))
    }
    toSender = PeerControlChannel.create(toSenderSocket as unknown as PeerSocket, (message) => {
      fromSender.push(message)
      relay(message, toReceiver)
    })
    toReceiver = PeerControlChannel.create(toReceiverSocket as unknown as PeerSocket, (message) =>
      relay(message, toSender)
    )
    attach(sender, senderSide)
    attach(receiver, receiverSide)
    await settle()

    expect(fromSender.some((m) => m.type === 'transfer-ready')).toBe(false)
    expect(fromSender.some((m) => m.type === 'transfer-start')).toBe(false)
    expect(transferReadyFrom(receiver, attacker)).toBeUndefined()
  })

  it('ignores offers and session-end from a peer that never proved the code', async () => {
    const { receiver } = await startSession()
    const attacker = crypto.keyPair()
    const [socket, receiverSide] = await link(attacker, receiver.keyPair)
    const channel = PeerControlChannel.create(socket as unknown as PeerSocket, () => {})
    attach(receiver, receiverSide)

    channel?.send({
      type: 'transfer-ready',
      transferId: 'f'.repeat(32),
      files: [{ id: 'x', transferId: 'f'.repeat(32), kind: 'text', content: 'injected' }]
    })
    channel?.send({ type: 'session-end' })
    await settle()

    expect(transferReadyFrom(receiver, attacker)).toBeUndefined()
    expect(
      receiver.events.some((e) => (e as { state?: string }).state === 'peer-session-ended')
    ).toBe(false)
  })
})

interface Seeded {
  keyPair: KeyPair
  stored: Map<string, Uint8Array>
  transferId: string
}

const FILE = b4a.from('the quarterly numbers '.repeat(5000))

async function seedShare(topic: string, transferId = 'seeded-1'): Promise<Seeded> {
  const salt = newContentSalt()
  const key = contentKey(topic, 'f1', salt)
  const chunks: Uint8Array[] = []
  for (let offset = 0; offset < FILE.length; offset += 64 * 1024) {
    chunks.push(cipherAt(key, offset, FILE.subarray(offset, offset + 64 * 1024)))
  }
  const manifest = sealManifest(topic, {
    transferId,
    salt,
    expiresAt: 5000,
    offers: [
      { id: 'f1', transferId, name: 'q3.txt', path: '/q3.txt', size: FILE.length, kind: 'file' },
      { id: 'n1', transferId, kind: 'text', content: 'read me first' }
    ],
    digests: new Map([['f1', b4a.concat(chunks.map(chunkDigest))]])
  })
  return {
    keyPair: crypto.keyPair(),
    transferId,
    stored: new Map([
      ['f1', b4a.concat(chunks)],
      ['manifest', manifest]
    ])
  }
}

async function connectSeeder(seeder: Seeded, party: Party): Promise<PeerControlMessage[]> {
  const [socket, partySide] = await link(seeder.keyPair, party.keyPair)
  const drive = PeerDrive.create(socket as unknown as PeerSocket)!
  const received: PeerControlMessage[] = []
  const channel = PeerControlChannel.create(socket as unknown as PeerSocket, (message) => {
    received.push(message)
    if (message.type !== 'seeded-fetch') return
    const id = message.blobId
    new SenderSession(new BytesReader(seeder.stored.get(id)!), drive.session(id), {
      transferId: id,
      name: id
    })
      .start()
      .catch((err: Error) => console.error('fake seeder failed', err))
  })!
  attach(party, partySide)
  channel.send({
    type: 'seeded-share',
    manifestSize: seeder.stored.get('manifest')!.length,
    expiresAt: 5000
  })
  return received
}

describe('TransferOrchestrator seeded shares', () => {
  async function receiverFor(topic: string): Promise<Party> {
    const receiver = await createParty()
    await receiver.orchestrator.join(topic)
    return receiver
  }

  const newTopic = () => b4a.toString(crypto.randomBytes(32), 'hex')

  it('offers the files and text a seeder holds for this code', async () => {
    const topic = newTopic()
    const receiver = await receiverFor(topic)
    const seeder = await seedShare(topic)
    await connectSeeder(seeder, receiver)

    await vi.waitFor(() =>
      expect(transferReadyFrom(receiver, seeder.keyPair)).toMatchObject({
        expiresAt: 5000,
        files: [{ name: 'q3.txt' }, { content: 'read me first' }]
      })
    )
  })

  it('downloads and decrypts a file with the sender gone', async () => {
    const topic = newTopic()
    const receiver = await receiverFor(topic)
    const seeder = await seedShare(topic)
    const asked = await connectSeeder(seeder, receiver)
    await vi.waitFor(() => expect(transferReadyFrom(receiver, seeder.keyPair)).toBeTruthy())

    const targetDir = await mkdtemp(join(tmpdir(), 'altersend-seeded-'))
    roots.push(targetDir)
    const { files } = await receiver.orchestrator.downloadFiles([
      { transferId: seeder.transferId, fileId: 'f1', path: '/q3.txt', size: FILE.length, targetDir }
    ])
    expect(files[0]).toMatchObject({ ok: true })
    expect(b4a.equals(await readFile(join(targetDir, 'q3.txt')), FILE)).toBe(true)
    expect(asked.some((m) => m.type === 'download-request')).toBe(false)
  })

  it('rejects a file the seeder altered', async () => {
    const topic = newTopic()
    const receiver = await receiverFor(topic)
    const seeder = await seedShare(topic)
    seeder.stored.get('f1')![70_000] ^= 1
    await connectSeeder(seeder, receiver)
    await vi.waitFor(() => expect(transferReadyFrom(receiver, seeder.keyPair)).toBeTruthy())

    const targetDir = await mkdtemp(join(tmpdir(), 'altersend-seeded-'))
    roots.push(targetDir)
    const { files } = await receiver.orchestrator.downloadFiles([
      { transferId: seeder.transferId, fileId: 'f1', path: '/q3.txt', size: FILE.length, targetDir }
    ])
    expect(files[0].ok).toBe(false)
    await expect(readFile(join(targetDir, 'q3.txt'))).rejects.toThrow()
  })

  it('ignores a seeder whose share was sealed with another code', async () => {
    const receiver = await receiverFor(newTopic())
    const seeder = await seedShare(newTopic())
    await connectSeeder(seeder, receiver)
    await settle()
    expect(transferReadyFrom(receiver, seeder.keyPair)).toBeUndefined()
  })

  it('switches to the seeder when the live sender ends the session', async () => {
    const { sender, receiver, topic } = await startSession()
    await connect(receiver, sender)
    let live: { transferId: string } | undefined
    await vi.waitFor(() => {
      live = transferReadyFrom(receiver, sender.keyPair) as { transferId: string } | undefined
      expect(live).toBeTruthy()
    })
    const seeder = await seedShare(topic, live!.transferId)
    await connectSeeder(seeder, receiver)
    await settle()
    expect(transferReadyFrom(receiver, seeder.keyPair)).toBeUndefined()

    await sender.orchestrator.disconnect()
    await vi.waitFor(() => expect(transferReadyFrom(receiver, seeder.keyPair)).toBeTruthy())
    expect(
      receiver.events.some((e) => (e as { state?: string }).state === 'peer-session-ended')
    ).toBe(false)
  })

  async function sharedOnline(expiresAt: number) {
    configureSeeder('d'.repeat(64))
    vi.spyOn(SeedClient.prototype, 'upload').mockResolvedValue({ expiresAt })
    vi.spyOn(SeedClient.prototype, 'remove').mockResolvedValue()
    const { sender, receiver, topic } = await startSession()
    await connect(receiver, sender)
    await vi.waitFor(() => expect(transferReadyFrom(receiver, sender.keyPair)).toBeTruthy())
    const live = transferReadyFrom(receiver, sender.keyPair) as { transferId: string }
    const summary = { name: 'note', moreCount: 0, fileCount: 0, textCount: 1, totalSize: 0 }
    const reply = await sender.orchestrator.seedTransfer({ expiresInDays: 7, summary })
    expect(reply).toEqual({ ok: true, expiresAt })
    return { sender, receiver, topic, transferId: live.transferId }
  }

  const sessionEnded = (party: Party) =>
    party.events.some((e) => (e as { state?: string }).state === 'peer-session-ended')

  it('sends a connected receiver to the seeder once the upload is done', async () => {
    const { sender, receiver, topic, transferId } = await sharedOnline(Date.now() + 60_000)
    await vi.waitFor(() => expect(receiver.swarm.lookAgain).toHaveBeenCalledTimes(1))

    await sender.orchestrator.disconnect()
    await settle()
    expect(sessionEnded(receiver)).toBe(false)

    const seeder = await seedShare(topic, transferId)
    await connectSeeder(seeder, receiver)
    await vi.waitFor(() => expect(transferReadyFrom(receiver, seeder.keyPair)).toBeTruthy())
  })

  it('tells a receiver that connects after the upload', async () => {
    const { sender, topic } = await sharedOnline(Date.now() + 60_000)
    const late = await createParty()
    await late.orchestrator.join(topic)
    await connect(late, sender)
    await vi.waitFor(() => expect(late.swarm.lookAgain).toHaveBeenCalledTimes(1))
  })

  it('ends the session as before when the online copy was deleted or ran out', async () => {
    const deleted = await sharedOnline(Date.now() + 60_000)
    await deleted.sender.orchestrator.removeSeed({ topic: deleted.topic })
    await settle()
    await deleted.sender.orchestrator.disconnect()
    await vi.waitFor(() => expect(sessionEnded(deleted.receiver)).toBe(true))

    const ranOut = await sharedOnline(Date.now() - 1)
    await ranOut.sender.orchestrator.disconnect()
    await vi.waitFor(() => expect(sessionEnded(ranOut.receiver)).toBe(true))
  })

  it('connects again when the list of files could not be fetched', async () => {
    const topic = newTopic()
    const receiver = await receiverFor(topic)
    const seeder = await seedShare(topic)
    const [socket, side] = await link(seeder.keyPair, receiver.keyPair)
    const drive = PeerDrive.create(socket as unknown as PeerSocket)!
    const channel = PeerControlChannel.create(socket as unknown as PeerSocket, (message) => {
      if (message.type !== 'seeded-fetch') return
      drive
        .session(message.blobId)
        .send({ type: 'cancel', transferId: message.blobId, reason: 'storage is down' })
    })!
    attach(receiver, side)
    channel.send({ type: 'seeded-share', manifestSize: 200, expiresAt: 5000 })
    await vi.waitFor(() =>
      expect(receiver.events).toContainEqual(
        expect.objectContaining({ state: 'peer-disconnected', peer: hex(seeder.keyPair.publicKey) })
      )
    )
  })

  it('does not show the seeder to the sender as a device', async () => {
    const sender = await createParty()
    const { topic } = await sender.orchestrator.host()
    await sender.orchestrator.shareFiles([{ path: '', kind: 'text', content: 'hi' }])
    const seeder = await seedShare(topic)
    addServingKey(hex(seeder.keyPair.publicKey))
    const received = await connectSeeder(seeder, sender)
    await settle()
    expect(JSON.stringify(sender.events)).not.toContain(hex(seeder.keyPair.publicKey))
    expect(received.some((m) => m.type === 'transfer-ready')).toBe(false)
  })

  it('still shows a peer that only claims to be the seeder', async () => {
    const sender = await createParty()
    const { topic } = await sender.orchestrator.host()
    await sender.orchestrator.shareFiles([{ path: '', kind: 'text', content: 'hi' }])
    const impostor = await seedShare(topic)
    await connectSeeder(impostor, sender)
    await settle()
    expect(sender.events).toContainEqual(
      expect.objectContaining({ state: 'peer-connected', peer: hex(impostor.keyPair.publicKey) })
    )
  })
})
