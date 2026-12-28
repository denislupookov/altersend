import crypto from 'hypercore-crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransferRole } from '../rpc/events'
import type { PeerControlMessage, TopicAuth } from './control-channel'
import { PeerAuth } from './peer-auth'
import type { PeerSession } from './swarm'
import { TOPIC_AUTH_VERSION, legacyTopicProof, topicProof } from './topic-auth'

const TOPIC = 'ab'.repeat(32)
const HANDSHAKE = crypto.randomBytes(32)
const PEER = 'peer'

function setup(role: TransferRole) {
  const sent: PeerControlMessage[] = []
  const destroy = vi.fn()
  const onReceiverAuthed = vi.fn()
  const onTimeout = vi.fn()
  const auth = new PeerAuth({
    role: () => role,
    currentTopic: () => TOPIC,
    onReceiverAuthed,
    onTimeout
  })
  const session = {
    peerKey: PEER,
    handshakeHash: HANDSHAKE,
    socket: { destroy },
    controlChannel: { send: (message: PeerControlMessage) => sent.push(message) }
  } as unknown as PeerSession

  const challenge = (): string => {
    auth.challenge(session)
    const last = sent.at(-1)
    if (last?.type !== 'challenge') throw new Error('no challenge was sent')
    return last.nonce
  }
  const reply = (proof: string, authVersion?: number) =>
    auth.verify({ type: 'auth', proof, authVersion } as TopicAuth, session)

  return { auth, session, challenge, reply, destroy, onReceiverAuthed, onTimeout }
}

const proofFrom = (role: TransferRole, nonce: string, handshake = HANDSHAKE) =>
  topicProof(TOPIC, nonce, handshake, role)

describe('PeerAuth', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('lets a receiver in that knows the code', () => {
    const { auth, session, challenge, reply, onReceiverAuthed } = setup('sender')
    reply(proofFrom('receiver', challenge()), TOPIC_AUTH_VERSION)
    expect(auth.isAuthed(PEER)).toBe(true)
    expect(onReceiverAuthed).toHaveBeenCalledWith(session, true)
  })

  it('says so when the same receiver proves the code again', () => {
    const { session, challenge, reply, onReceiverAuthed } = setup('sender')
    reply(proofFrom('receiver', challenge()), TOPIC_AUTH_VERSION)
    reply(proofFrom('receiver', challenge()), TOPIC_AUTH_VERSION)
    expect(onReceiverAuthed).toHaveBeenLastCalledWith(session, false)
  })

  it('drops a receiver with a wrong, copied or reflected proof', () => {
    const wrong = [
      () => 'ab'.repeat(32),
      (nonce: string) => proofFrom('receiver', nonce, crypto.randomBytes(32)),
      (nonce: string) => proofFrom('sender', nonce)
    ]
    for (const proofFor of wrong) {
      const { auth, challenge, reply, destroy } = setup('sender')
      reply(proofFor(challenge()), TOPIC_AUTH_VERSION)
      expect(auth.isAuthed(PEER)).toBe(false)
      expect(destroy).toHaveBeenCalledOnce()
    }
  })

  it('does not take a proof that nobody asked for', () => {
    const { auth, reply } = setup('sender')
    reply(proofFrom('receiver', 'ab'.repeat(32)), TOPIC_AUTH_VERSION)
    expect(auth.isAuthed(PEER)).toBe(false)
  })

  it('takes the old proof from a receiver, never from a sender', () => {
    const sender = setup('sender')
    sender.reply(legacyTopicProof(TOPIC, sender.challenge()))
    expect(sender.auth.isAuthed(PEER)).toBe(true)

    const receiver = setup('receiver')
    receiver.reply(legacyTopicProof(TOPIC, receiver.challenge()))
    expect(receiver.auth.isAuthed(PEER)).toBe(false)
  })

  it('reports a receiver that never proves the code', () => {
    const { challenge, onTimeout } = setup('sender')
    challenge()
    vi.runAllTimers()
    expect(onTimeout).toHaveBeenCalledWith(PEER)
  })

  it('stays quiet once the receiver is in, or gone', () => {
    const passed = setup('sender')
    passed.reply(proofFrom('receiver', passed.challenge()), TOPIC_AUTH_VERSION)
    const gone = setup('sender')
    gone.challenge()
    gone.auth.forget(PEER)
    vi.runAllTimers()
    expect(passed.onTimeout).not.toHaveBeenCalled()
    expect(gone.onTimeout).not.toHaveBeenCalled()
  })

  it('forgets everyone on reset', () => {
    const { auth, challenge, reply } = setup('sender')
    reply(proofFrom('receiver', challenge()), TOPIC_AUTH_VERSION)
    auth.reset()
    expect(auth.isAuthed(PEER)).toBe(false)
    expect(auth.isPending(PEER)).toBe(false)
  })
})
