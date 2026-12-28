import crypto from 'hypercore-crypto'
import type { TransferRole } from '../rpc/events'
import type { TopicAuth, TopicChallenge } from './control-channel'
import type { PeerSession } from './swarm'
import { TOPIC_AUTH_VERSION, legacyTopicProof, topicProof, type TopicAuthRole } from './topic-auth'

const AUTH_TIMEOUT_MS = 10000
const NONCE_BYTES = 32

export interface PeerAuthDeps {
  role: () => TransferRole | null
  currentTopic: () => string | null
  onReceiverAuthed: (session: PeerSession, isNew: boolean) => void
  onTimeout: (peerKey: string) => void
}

export class PeerAuth {
  private readonly deps: PeerAuthDeps
  private readonly nonces = new Map<string, string>()
  private readonly authed = new Set<string>()
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()

  constructor(deps: PeerAuthDeps) {
    this.deps = deps
  }

  isAuthed(peerKey: string): boolean {
    return this.authed.has(peerKey)
  }

  isPending(peerKey: string): boolean {
    return this.nonces.has(peerKey)
  }

  challenge({ peerKey, controlChannel }: PeerSession): void {
    const role = this.deps.role()
    if (!role) return
    const nonce = crypto.randomBytes(NONCE_BYTES).toString('hex')
    this.nonces.set(peerKey, nonce)
    controlChannel.send({ type: 'challenge', nonce, authVersion: TOPIC_AUTH_VERSION })
    if (role !== 'sender') return
    this.timers.set(
      peerKey,
      setTimeout(() => {
        this.timers.delete(peerKey)
        if (!this.authed.has(peerKey)) this.deps.onTimeout(peerKey)
      }, AUTH_TIMEOUT_MS)
    )
  }

  answer(message: TopicChallenge, session: PeerSession): void {
    if (message.authVersion !== TOPIC_AUTH_VERSION) return
    const topic = this.deps.currentTopic()
    if (!topic || !session.handshakeHash) return
    const role: TopicAuthRole = this.deps.role() === 'receiver' ? 'receiver' : 'sender'
    session.controlChannel.send({
      type: 'auth',
      authVersion: TOPIC_AUTH_VERSION,
      proof: topicProof(topic, message.nonce, session.handshakeHash, role)
    })
  }

  verify(message: TopicAuth, session: PeerSession): void {
    const role = this.deps.role()
    if (!role) return
    const { peerKey } = session
    const nonce = this.nonces.get(peerKey)
    if (!nonce) return
    const expected = this.expectedProof(message.authVersion, nonce, session)
    if (!expected) return
    if (message.proof !== expected) {
      if (role === 'receiver') return
      console.warn('PeerAuth: peer failed topic auth', peerKey)
      this.clearTimer(peerKey)
      session.socket.destroy()
      return
    }

    const isNew = !this.authed.has(peerKey)
    this.nonces.delete(peerKey)
    this.authed.add(peerKey)
    if (role === 'receiver') return
    this.clearTimer(peerKey)
    this.deps.onReceiverAuthed(session, isNew)
  }

  forget(peerKey: string): void {
    this.nonces.delete(peerKey)
    this.authed.delete(peerKey)
    this.clearTimer(peerKey)
  }

  reset(): void {
    for (const timer of this.timers.values()) clearTimeout(timer)
    this.timers.clear()
    this.authed.clear()
    this.nonces.clear()
  }

  private expectedProof(
    authVersion: number | undefined,
    nonce: string,
    session: PeerSession
  ): string | null {
    const topic = this.deps.currentTopic()
    if (!topic) return null
    const role = this.deps.role()
    if (authVersion === undefined) {
      return role === 'sender' ? legacyTopicProof(topic, nonce) : null
    }
    if (authVersion !== TOPIC_AUTH_VERSION || !session.handshakeHash) return null
    const prover: TopicAuthRole = role === 'sender' ? 'receiver' : 'sender'
    return topicProof(topic, nonce, session.handshakeHash, prover)
  }

  private clearTimer(peerKey: string): void {
    clearTimeout(this.timers.get(peerKey))
    this.timers.delete(peerKey)
  }
}
