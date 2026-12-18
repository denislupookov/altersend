import Protomux, { type ProtomuxMessage } from 'protomux'
import c from 'compact-encoding'
import crypto from 'hypercore-crypto'
import type { PeerSocket } from 'hyperswarm'
import {
  sendFile,
  type ChunkHeader,
  type ControlMessage,
  type DriveChannel
} from '@altersend/drive'
import { DRIVE_PROTOCOL, chunkEncoding, type ChunkFrame } from '@altersend/drive/transport'
import { isOfficialRelayHost, proToken } from '../relay/config'
import { RateLimiter } from './rate-limiter'
import { remoteHostOf } from './utils'

interface Session {
  onMessage?: (message: ControlMessage) => void
  onChunk?: (header: ChunkHeader, data: Uint8Array) => void
  pendingCancel?: ControlMessage
}

type ProtomuxChannelLike = NonNullable<ReturnType<Protomux['createChannel']>>

export const PEER_DISCONNECTED_REASON = 'Peer disconnected'

export function chunkDigest(data: Uint8Array): Uint8Array {
  return crypto.hash(data)
}

const FREE_RELAY_BYTES_PER_SECOND = 1024 ** 2

function cancelForDisconnect(transferId: string): ControlMessage {
  return { type: 'cancel', transferId, reason: PEER_DISCONNECTED_REASON }
}

export class PeerDrive {
  private readonly channel: ProtomuxChannelLike
  private readonly control: ProtomuxMessage<ControlMessage>
  private readonly chunk: ProtomuxMessage<ChunkFrame>
  private readonly sessions = new Map<string, Session>()
  private readonly socket: PeerSocket
  private readonly writable: (() => void)[] = []
  private inFlightBytes = 0
  private readonly sends = new Map<string, { abort: AbortController; done: Promise<void> }>()
  private destroyed = false
  private peerPro = false
  private readonly relayLimiter: RateLimiter

  readonly supported: Promise<boolean>

  private constructor(channel: ProtomuxChannelLike, socket: PeerSocket, relayLimiter: RateLimiter) {
    this.channel = channel
    this.socket = socket
    this.relayLimiter = relayLimiter
    socket.on('drain', this.onDrain)
    this.control = channel.addMessage<ControlMessage>({
      encoding: c.json,
      onmessage: (message) => {
        if (message && typeof message.transferId === 'string') {
          this.sessions.get(message.transferId)?.onMessage?.(message)
        }
      }
    })
    this.chunk = channel.addMessage<ChunkFrame>({
      encoding: chunkEncoding,
      onmessage: ({ transferId, index, data }) => {
        this.sessions.get(transferId)?.onChunk?.({ transferId, index }, data)
      }
    })
    channel.open()
    this.supported = channel.fullyOpened()
  }

  static create(
    socket: PeerSocket,
    relayLimiter = new RateLimiter(FREE_RELAY_BYTES_PER_SECOND)
  ): PeerDrive | null {
    const channel = Protomux.from(socket).createChannel({ protocol: DRIVE_PROTOCOL })
    return channel ? new PeerDrive(channel, socket, relayLimiter) : null
  }

  setPeerPro(pro: boolean): void {
    this.peerPro = pro
  }

  private onFreeRelay(): boolean {
    if (this.peerPro || proToken() !== null) return false
    return isOfficialRelayHost(remoteHostOf(this.socket))
  }

  session(fileId: string): DriveChannel {
    const session: Session = {}
    if (this.destroyed) session.pendingCancel = cancelForDisconnect(fileId)
    else this.sessions.set(fileId, session)

    return {
      send: (message) => this.control.send(message),
      sendChunk: (header, data) => {
        this.inFlightBytes += data.length
        this.chunk.send({ ...header, data })
      },
      onMessage: (handler) => {
        session.onMessage = handler
        if (session.pendingCancel) handler(session.pendingCancel)
      },
      onChunk: (handler) => {
        session.onChunk = handler
      },
      bufferedAmount: () => this.outstandingBytes(),
      whenWritable: () => this.whenWritable(),
      pace: (bytes) => (this.onFreeRelay() ? this.relayLimiter.take(bytes) : Promise.resolve()),
      close: () => {
        this.sessions.delete(fileId)
      }
    }
  }

  private readonly onDrain = (): void => {
    this.inFlightBytes = 0
    this.releaseWaiters()
  }

  private releaseWaiters(): void {
    const waiting = this.writable.splice(0)
    for (const resolve of waiting) resolve()
  }

  private whenWritable(): Promise<void> {
    if (this.destroyed || this.channel.drained) return Promise.resolve()
    return new Promise((resolve) => this.writable.push(resolve))
  }

  private outstandingBytes(): number {
    if (this.destroyed || this.channel.drained) this.inFlightBytes = 0
    return this.inFlightBytes
  }

  async serve(fileId: string, name: string, localPath: string | null): Promise<void> {
    const previous = this.sends.get(fileId)
    const abort = new AbortController()
    let settle!: () => void
    const done = new Promise<void>((resolve) => {
      settle = resolve
    })
    this.sends.set(fileId, { abort, done })

    if (previous) {
      previous.abort.abort()
      await previous.done
    }

    let channel: DriveChannel | null = null

    try {
      if (!(await this.supported)) return
      if (!localPath) {
        this.control.send({
          type: 'cancel',
          transferId: fileId,
          reason: 'File is no longer readable on the sender'
        })
        return
      }
      channel = this.session(fileId)

      await sendFile(localPath, channel, {
        transferId: fileId,
        name,
        signal: abort.signal,
        notifyPeerOnCancel: false,
        digest: chunkDigest
      })
    } finally {
      channel?.close()
      if (this.sends.get(fileId)?.abort === abort) this.sends.delete(fileId)
      settle()
    }
  }

  cancel(): void {
    for (const entry of this.sends.values()) entry.abort.abort()
  }

  destroy(): void {
    this.destroyed = true
    this.socket.off('drain', this.onDrain)
    this.releaseWaiters()
    this.cancel()
    for (const [transferId, session] of this.sessions) {
      const cancel = cancelForDisconnect(transferId)
      if (session.onMessage) session.onMessage(cancel)
      else session.pendingCancel = cancel
    }
    this.sessions.clear()

    try {
      this.channel.close()
    } catch {}
  }
}
