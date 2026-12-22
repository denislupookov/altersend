import type { DeviceType } from '../identity/device-type'
import type { RememberedPeer } from '../peers/remembered-peer'
import type { DeviceInvite } from '../transfer/control-channel'
import { whenOfficialRelaysKnown } from '../relay/conf'
import { pushGatewayKeys } from './config'
import { PUSH_PAYLOAD_VERSION } from './encoding'
import { forwardPush } from './gateway'
import { derivePushKey, derivePushTopic } from './keys'
import { sealInvite } from './seal'

const PUSH_DEVICE_TYPES: ReadonlySet<DeviceType> = new Set(['phone', 'tablet'])

export function canReceivePush(peer: RememberedPeer): boolean {
  return PUSH_DEVICE_TYPES.has(peer.deviceType)
}

export async function notifyOfflinePeer(
  peer: RememberedPeer,
  invite: DeviceInvite,
  signal: AbortSignal
): Promise<boolean> {
  if (!canReceivePush(peer)) return false
  await whenOfficialRelaysKnown()
  if (signal.aborted) return false
  return forwardPush(
    pushGatewayKeys(),
    {
      payload: {
        version: PUSH_PAYLOAD_VERSION,
        discoveryKey: derivePushTopic(peer.rendezvousTopic, peer.remoteDevicePubkey),
        payload: sealInvite(
          derivePushKey(peer.rendezvousTopic, peer.remoteDevicePubkey),
          invite,
          Date.now()
        )
      }
    },
    signal
  )
}
