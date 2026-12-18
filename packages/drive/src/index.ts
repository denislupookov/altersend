export { SenderSession, type SenderOptions } from './engine/sender'
export {
  ReceiverSession,
  type ReceiverOptions,
  type ReceiverVerifyOptions,
  type VerifyResult
} from './engine/receiver'
export { IntegrityError, VerifyMismatchError } from './engine/errors'
export { PEER_SILENCE_TIMEOUT_MS } from './engine/constants'
export { Bitmap } from './engine/bitmap'
export { selectChunkSize, chunkCount, chunkRange, type ChunkRange } from './engine/chunker'
export type {
  ChunkReader,
  ChunkWriter,
  DriveChannel,
  ChunkHeader,
  ControlMessage,
  StartMessage,
  NeedMessage,
  CompleteMessage,
  AckMessage,
  CancelMessage,
  VerifyMessage,
  DigestsMessage,
  ChunkDigest
} from './engine/types'
