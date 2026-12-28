declare function setTimeout(callback: () => void, ms: number): unknown
declare function clearTimeout(handle: unknown): void

declare module 'hypercore-crypto' {
  export function randomBytes(n: number): Buffer
  export function discoveryKey(topic: Uint8Array): Uint8Array
  export function keyPair(seed?: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array }
  export function hash(data: Uint8Array | Uint8Array[], out?: Uint8Array): Uint8Array
  export function sign(message: Uint8Array, secretKey: Uint8Array): Uint8Array
  export function verify(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): boolean

  const _default: {
    randomBytes: typeof randomBytes
    discoveryKey: typeof discoveryKey
    keyPair: typeof keyPair
    hash: typeof hash
    sign: typeof sign
    verify: typeof verify
  }
  export default _default
}

declare module 'hyperdb' {
  export interface HyperDBInstance {
    insert(collection: string, record: unknown): Promise<void>
    get(collection: string, key: Record<string, string>): Promise<Record<string, unknown> | null>
    delete(collection: string, key: Record<string, string>): Promise<void>
    find(
      collection: string,
      query?: Record<string, unknown>
    ): AsyncIterable<Record<string, unknown>>
    flush(): Promise<void>
    close(): Promise<void>
  }
  const HyperDB: {
    rocks(path: string, definition: unknown): HyperDBInstance
    bee(core: unknown, definition: unknown): HyperDBInstance
  }
  export default HyperDB
}

declare module 'hyperswarm' {
  import { EventEmitter } from 'events'

  export interface NoiseKeyPair {
    publicKey: Uint8Array
    secretKey: Uint8Array
  }
  export interface PeerInfo {
    publicKey: Uint8Array
    ban(banned: boolean): void
  }
  export interface PeerSocket {
    handshakeHash: Uint8Array | null
    on(event: 'close', cb: () => void): this
    on(event: 'drain', cb: () => void): this
    off(event: 'drain', cb: () => void): this
    on(event: 'error', cb: (err: Error) => void): this
    destroy(err?: Error): void
  }
  export interface SwarmTopic {
    refresh(): Promise<boolean | undefined>
  }
  export interface SwarmDiscoverySession extends SwarmTopic {
    flushed(): Promise<void>
  }

  export default class Hyperswarm extends EventEmitter {
    constructor(opts?: {
      keyPair?: NoiseKeyPair
      firewall?: (remotePublicKey: Uint8Array) => boolean
      relayThrough?: ((force: boolean, swarm: unknown) => Uint8Array[] | null) | Uint8Array[] | null
    })
    readonly dht: {
      readonly online: boolean
      readonly randomized: boolean
      readonly stats: { requests: { responses: number } }
      connect(publicKey: Uint8Array, opts?: unknown): unknown
      fullyBootstrapped(): Promise<void>
    }
    readonly connecting: number
    join(
      discoveryKey: Uint8Array,
      opts?: { server?: boolean; client?: boolean }
    ): SwarmDiscoverySession
    leave(discoveryKey: Uint8Array): unknown
    topics(): Iterable<SwarmTopic>
    destroy(): Promise<void>
    on(event: 'connection', cb: (socket: PeerSocket, info: PeerInfo) => void): this
    on(event: 'update', cb: () => void): this
    on(event: 'ban', cb: (info: PeerInfo) => void): this
  }
}

declare module 'hyperdht' {
  export interface MutableRecord {
    seq: number
    value: Uint8Array
    signature: Uint8Array
  }
  export default class HyperDHT {
    readonly online: boolean
    readonly randomized: boolean
    readonly stats: { requests: { responses: number } }
    constructor(opts?: { bootstrap?: unknown })
    fullyBootstrapped(): Promise<void>
    mutableGet(
      publicKey: Uint8Array,
      opts?: { latest?: boolean; seq?: number }
    ): Promise<MutableRecord | null>
    destroy(): Promise<void>
  }
}

declare module 'protomux' {
  export interface ProtomuxMessage<T = unknown> {
    send(message: T): void
  }
  export interface ProtomuxChannel {
    addMessage<T = unknown>(opts: {
      encoding: unknown
      onmessage?: (message: T) => void
    }): ProtomuxMessage<T>
    open(): void
    close(): void
    fullyOpened(): Promise<boolean>
    readonly drained: boolean
  }
  export default class Protomux {
    static from(socket: unknown): Protomux
    createChannel(opts: {
      protocol: string
      onopen?: () => void
      onclose?: (isRemote: boolean) => void
    }): ProtomuxChannel | null
  }
}

declare module 'compact-encoding' {
  export interface EncodingState {
    start: number
    end: number
    buffer: Uint8Array | null
  }
  export interface Encoding<T> {
    preencode(state: EncodingState, value: T): void
    encode(state: EncodingState, value: T): void
    decode(state: EncodingState): T
  }
  export const json: unknown
  export const string: Encoding<string>
  export const uint: Encoding<number>
  export const raw: Encoding<Uint8Array>
  export const buffer: Encoding<Uint8Array | null>
  export const none: Encoding<null>
  export function frame<T>(encoding: Encoding<T>): Encoding<T>
  export function encode<T>(encoding: Encoding<T>, value: T): Uint8Array
  export function decode<T>(encoding: Encoding<T>, buffer: Uint8Array): T
  const _default: {
    json: typeof json
    string: typeof string
    uint: typeof uint
    raw: typeof raw
    buffer: typeof buffer
    none: typeof none
    frame: typeof frame
    encode: typeof encode
    decode: typeof decode
  }
  export default _default
}

declare module 'sodium-universal' {
  const sodium: {
    crypto_aead_chacha20poly1305_ietf_NPUBBYTES: number
    crypto_aead_chacha20poly1305_ietf_ABYTES: number
    randombytes_buf(buffer: Uint8Array): void
    crypto_aead_chacha20poly1305_ietf_encrypt(
      cipher: Uint8Array,
      message: Uint8Array,
      additionalData: Uint8Array | null,
      secretNonce: null,
      nonce: Uint8Array,
      key: Uint8Array
    ): number
    crypto_aead_chacha20poly1305_ietf_decrypt(
      message: Uint8Array,
      secretNonce: null,
      cipher: Uint8Array,
      additionalData: Uint8Array | null,
      nonce: Uint8Array,
      key: Uint8Array
    ): number
  }
  export default sodium
}

declare module 'protomux-rpc-client' {
  import type { Encoding } from 'compact-encoding'

  export interface MakeRequestOptions<Req, Res> {
    requestEncoding?: Encoding<Req>
    responseEncoding?: Encoding<Res>
    timeout?: number
  }

  export default class ProtomuxRpcClient {
    constructor(dht: unknown, opts?: { requestTimeout?: number })
    makeRequest<Req, Res>(
      key: Uint8Array,
      methodName: string,
      args: Req,
      opts?: MakeRequestOptions<Req, Res>
    ): Promise<Res>
    close(): Promise<void>
  }
}

declare module 'bare-process' {
  type ProcessEvent = 'beforeExit' | 'SIGTERM' | 'SIGINT' | 'suspend' | 'resume'
  const process: {
    on(event: ProcessEvent, handler: (...args: unknown[]) => void): void
  }
  export default process
}

declare module 'bare-fs' {
  interface RmOptions {
    recursive?: boolean
    force?: boolean
  }
  interface MkdirOptions {
    recursive?: boolean
  }
  interface Stats {
    size: number
    mtimeMs: number
    isFile(): boolean
  }

  export function rmSync(path: string, opts?: RmOptions): void
  export function readFileSync(path: string, encoding: BufferEncoding): string
  export function mkdirSync(path: string, opts?: MkdirOptions): void
  export function writeFileSync(path: string, data: string, encoding: BufferEncoding): void
  export function renameSync(from: string, to: string): void
  export function unlinkSync(path: string): void

  export const promises: {
    rm(path: string, opts?: RmOptions): Promise<void>
    unlink(path: string): Promise<void>
    readFile(path: string, encoding: BufferEncoding): Promise<string>
    writeFile(path: string, data: string, encoding: BufferEncoding): Promise<void>
    rename(from: string, to: string): Promise<void>
    mkdir(path: string, opts?: MkdirOptions): Promise<void>
    readdir(path: string): Promise<string[]>
    stat(path: string): Promise<Stats>
  }

  const _default: {
    rmSync: typeof rmSync
    readFileSync: typeof readFileSync
    mkdirSync: typeof mkdirSync
    writeFileSync: typeof writeFileSync
    renameSync: typeof renameSync
    unlinkSync: typeof unlinkSync
    promises: typeof promises
  }
  export default _default
}

declare module 'bare-rpc' {
  export interface RPCRequest {
    readonly command: number
    readonly data: Uint8Array
    reply(data: string | Uint8Array): void
  }
  export interface RPCMessage {
    send(data: string | Uint8Array): void
  }
  export interface RPCRequestHandle extends RPCMessage {
    reply(): Promise<Uint8Array>
  }

  export default class RPC {
    constructor(stream: unknown, onmessage: (req: RPCRequest) => void | Promise<void>)
    event(command: number): RPCMessage
    request(command: number): RPCRequestHandle
  }
}

// Bare runtime globals exposed in worklet contexts only.
interface BareGlobal {
  IPC: unknown
  argv: string[]
}
declare var Bare: BareGlobal
declare var Pear: unknown
