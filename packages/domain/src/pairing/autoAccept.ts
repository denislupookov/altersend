import { useState } from 'react'
import { areFilesDownloaded } from '../receive/downloadModel'
import { getTransferActivity } from '../transfer/activity'
import { isPairedDevice } from '../transfer/pairedDevice'
import type { IncomingInvite, TransferSessionState } from '../transfer/types'

export interface AutoAcceptStoragePort {
  read(): boolean
  write(enabled: boolean): void
}

export function useAutoAcceptSetting(storage: AutoAcceptStoragePort) {
  const [enabled, setEnabledState] = useState(() => storage.read())

  const setEnabled = (next: boolean) => {
    if (next === enabled) return
    setEnabledState(next)
    storage.write(next)
  }

  return { enabled, setEnabled }
}

function isFromTransferPeer(state: TransferSessionState, invite: IncomingInvite): boolean {
  if (!state.transferPeerKey) return false
  const device = state.remember.peerDevices[state.transferPeerKey]
  return device?.toLowerCase() === invite.remoteDevicePubkey.toLowerCase()
}

function isReceiving(state: TransferSessionState, invite: IncomingInvite): boolean {
  if (state.connectionState !== 'peer-connected' || state.sessionEndedByPeer) return false
  if (areFilesDownloaded(state.incomingFileOffers, state.receiveDownloadStates)) return false
  return getTransferActivity(state).active || !isFromTransferPeer(state, invite)
}

export function canAutoAcceptInvite(
  state: TransferSessionState,
  invite: IncomingInvite,
  enabled: boolean
): boolean {
  if (!enabled) return false
  if (state.role === 'sender') return false
  if (state.selectedFiles.length > 0) return false
  if (isReceiving(state, invite)) return false

  return isPairedDevice(state.peers, invite.remoteDevicePubkey)
}
