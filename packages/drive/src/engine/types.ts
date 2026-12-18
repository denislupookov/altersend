export interface AbortLike {
  readonly aborted: boolean
  addEventListener(type: 'abort', listener: () => void): void
  removeEventListener(type: 'abort', listener: () => void): void
}

export interface ChunkReader {
  size(): Promise<number>
  read(offset: number, length: number): Promise<Uint8Array>
  close(): Promise<void>
}

export interface ChunkWriter {
  allocate(size: number): Promise<void>
  write(offset: number, data: Uint8Array): Promise<void>
  finalize(): Promise<string>
  abort(): Promise<void>
  read?(offset: number, length: number): Promise<Uint8Array>
  /** Called before saving resume state, so the state never claims bytes not yet on disk. */
  sync?(): Promise<void>
}

export type ChunkDigest = (data: Uint8Array) => Uint8Array

export interface DriveChannel {
  send(message: ControlMessage): void
  sendChunk(header: ChunkHeader, data: Uint8Array): void
  onMessage(handler: (message: ControlMessage) => void): void
  onChunk(handler: (header: ChunkHeader, data: Uint8Array) => void): void
  bufferedAmount(): number
  whenWritable?(): Promise<void>
  pace?(bytes: number): Promise<void>
  close(): void
}

export interface ChunkHeader {
  transferId: string
  index: number
}

export type ControlMessage =
  | StartMessage
  | NeedMessage
  | CompleteMessage
  | AckMessage
  | CancelMessage
  | VerifyMessage
  | DigestsMessage

export interface StartMessage {
  type: 'start'
  transferId: string
  name: string
  size: number
  chunkSize: number
}

export interface NeedMessage {
  type: 'need'
  transferId: string
  indices: number[]
}

export interface CompleteMessage {
  type: 'complete'
  transferId: string
}

export interface AckMessage {
  type: 'ack'
  transferId: string
  savedTo: string
}

export interface CancelMessage {
  type: 'cancel'
  transferId: string
  reason?: string
}

export interface VerifyMessage {
  type: 'verify'
  transferId: string
  indices: number[]
}

/** `digests: null`: the sender cannot hash, so the receiver must not trust its local bytes. */
export interface DigestsMessage {
  type: 'digests'
  transferId: string
  indices: number[]
  digests: string[] | null
}
