export type * from '../../../../packages/core/src/worklet/rpc/protocol'
export type * from '../../../../packages/core/src/worklet/rpc/events'
export type * from '../../../../packages/core/src/worklet/transfer/control-channel'
export type { RememberedPeer } from '../../../../packages/core/src/worklet/peers/remembered-peer'
export { isValidHexKey } from '../../../../packages/core/src/worklet/transfer/utils'

export const TRANSFER_ERROR_CODES = {
  peerUnreachable: 'peer_unreachable',
  relayBusy: 'relay_busy',
  directBlocked: 'direct_blocked',
  relayOff: 'relay_off',
  invalidTopic: 'invalid_topic',
  joinFailed: 'join_failed',
  transferFailed: 'transfer_failed',
  downloadFailed: 'download_failed'
} as const

export const MAX_DISPLAY_NAME_LEN = 256

export const MAX_FILES_PER_TRANSFER = 10_000

export const MAX_TEXT_CONTENT_LEN = 65_536
