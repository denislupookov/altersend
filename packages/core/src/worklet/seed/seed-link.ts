import Protomux, { type ProtomuxMessage, type ProtomuxChannel } from 'protomux'
import c from 'compact-encoding'
import type { ChunkHeader, ControlMessage, DriveChannel } from '@altersend/drive'
import { DRIVE_PROTOCOL, chunkEncoding, type ChunkFrame } from '@altersend/drive/transport'
import { SEED_PROTOCOL, type SeedCommand, type SeedReply, type SeedReplyType } from './protocol'
import { SeedRejectedError } from './seed-rejected-error'

interface Session {
  onMessage?: (message: ControlMessage) => void
  onChunk?: (header: ChunkHeader, data: Uint8Array) => void
}

export interface SeedSocket {
  on(event: 'drain' | 'close', listener: () => void): unknown
  on(event: 'error', listener: (err: Error) => void): unknown
  off(event: 'drain', listener: () => void): unknown
  destroy(): void
}

interface Waiter {
  type: SeedReplyType
  resolve: (reply: SeedReply) => void
  reject: (err: Error) => void
}

export class SeedLink {
  private readonly seed: ProtomuxMessage<unknown>
  private readonly driveControl: ProtomuxMessage<ControlMessage>
  private readonly chunk: ProtomuxMessage<ChunkFrame>
  private readonly channels: ProtomuxChannel[] = []
  private readonly sessions = new Map<string, Session>()
  private readonly writable: (() => void)[] = []
  private waiter: Waiter | null = null
  private inFlightBytes = 0
  private failure: Error | null = null

  constructor(private readonly socket: SeedSocket) {
    const mux = Protomux.from(socket)
    socket.on('drain', this.onDrain)
    socket.on('close', () => this.fail(new Error('Lost the connection to the seeder')))
    socket.on('error', (err) => this.fail(err))

    const seedChannel = this.createChannel(mux, SEED_PROTOCOL, () =>
      this.fail(new Error('The seeder does not speak this protocol'))
    )
    this.seed = seedChannel.addMessage<unknown>({
      encoding: c.json,
      onmessage: (reply) => this.onReply(reply as SeedReply)
    })
    seedChannel.open()

    const driveChannel = this.createChannel(mux, DRIVE_PROTOCOL)
    this.driveControl = driveChannel.addMessage<ControlMessage>({
      encoding: c.json,
      onmessage: (message) => {
        if (message && typeof message.transferId === 'string') {
          this.sessions.get(message.transferId)?.onMessage?.(message)
        }
      }
    })
    this.chunk = driveChannel.addMessage<ChunkFrame>({
      encoding: chunkEncoding,
      onmessage: ({ transferId, index, data }) => {
        this.sessions.get(transferId)?.onChunk?.({ transferId, index }, data)
      }
    })
    driveChannel.open()
  }

  private createChannel(mux: Protomux, protocol: string, onclose?: () => void): ProtomuxChannel {
    const channel = mux.createChannel({ protocol, onclose })
    if (!channel) throw new Error(`${protocol} is already open on this socket`)
    this.channels.push(channel)
    return channel
  }

  send(command: SeedCommand): void {
    this.seed.send(command)
  }

  expect<T extends SeedReplyType>(
    type: T,
    timeoutMs: number
  ): Promise<Extract<SeedReply, { type: T }>> {
    if (this.failure) return Promise.reject(this.failure)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.fail(new Error(`The seeder did not answer within ${timeoutMs}ms`)),
        timeoutMs
      )
      this.waiter = {
        type,
        resolve: (reply) => {
          clearTimeout(timer)
          resolve(reply as Extract<SeedReply, { type: T }>)
        },
        reject: (err) => {
          clearTimeout(timer)
          reject(err)
        }
      }
    })
  }

  private onReply(reply: SeedReply): void {
    if (reply.type === 'seed-rejected') {
      this.fail(new SeedRejectedError(reply.code, reply.reason))
      return
    }
    const waiter = this.waiter
    if (!waiter || waiter.type !== reply.type) return
    this.waiter = null
    waiter.resolve(reply)
  }

  driveSession(id: string): DriveChannel {
    const session: Session = {}
    this.sessions.set(id, session)
    return {
      send: (message) => this.driveControl.send(message),
      sendChunk: (header, data) => {
        this.inFlightBytes += data.length
        this.chunk.send({ ...header, data })
      },
      onMessage: (handler) => {
        session.onMessage = handler
      },
      onChunk: (handler) => {
        session.onChunk = handler
      },
      bufferedAmount: () => this.outstandingBytes(),
      whenWritable: () => this.whenWritable(),
      close: () => {
        this.sessions.delete(id)
      }
    }
  }

  private readonly onDrain = (): void => {
    this.inFlightBytes = 0
    for (const resolve of this.writable.splice(0)) resolve()
  }

  private drained(): boolean {
    return this.failure !== null || this.channels.every((channel) => channel.drained !== false)
  }

  private whenWritable(): Promise<void> {
    if (this.drained()) return Promise.resolve()
    return new Promise((resolve) => this.writable.push(resolve))
  }

  private outstandingBytes(): number {
    if (this.drained()) this.inFlightBytes = 0
    return this.inFlightBytes
  }

  fail(err: Error): void {
    if (this.failure) return
    this.failure = err
    this.socket.off('drain', this.onDrain)
    for (const [transferId, session] of this.sessions) {
      session.onMessage?.({ type: 'cancel', transferId, reason: err.message })
    }
    this.sessions.clear()
    this.onDrain()
    this.waiter?.reject(err)
    this.waiter = null
    for (const channel of this.channels) channel.close()
    this.socket.destroy()
  }

  throwIfFailed(): void {
    if (this.failure) throw this.failure
  }

  get error(): Error | null {
    return this.failure
  }
}
