export { createTransferWorkerClient } from './client/worker-client'
export type {
  WorkerClient,
  TransferWorkerClientOptions,
  TransferWorkerProcess
} from './client/worker-client'

export { isPathSafe, isValidHexKey } from './worklet/transfer/utils'

export { API } from './worklet/rpc/protocol'
export type {
  CustomRelayInput,
  SetRelayConfigInput,
  TestCustomRelayReply,
  NetworkCheckReply,
  NetworkStatus,
  TransferRPC,
  TransferMethod,
  TransferRole,
  RendererTransferEvent,
  IncomingFileOffer,
  HostReply,
  JoinReply,
  ShareFilesReply,
  DownloadFilesReply,
  DisconnectReply,
  DownloadFileRequest,
  DownloadFileResult,
  ShareFileRequest,
  RememberVoteInput,
  RememberVoteReply,
  InviteResponseInput,
  InviteResponseReply,
  RenamePeerInput,
  InitDeviceSecretReply,
  DeviceSecretInit,
  PushRouteInfo
} from './worklet/rpc/protocol'

export { TRANSFER_ERROR_CODES } from './worklet/rpc/events'
export type {
  ConnectReason,
  ConnectStage,
  TransferStatus,
  TransferErrorCode
} from './worklet/rpc/events'
export { MAX_DISPLAY_NAME_LEN } from './worklet/peers/remembered-peer'
export { MAX_FILES_PER_TRANSFER, MAX_TEXT_CONTENT_LEN } from './worklet/transfer/control-validation'
export type { RememberedPeer } from './worklet/peers/remembered-peer'
export type { DeviceType } from './worklet/identity/device-type'
