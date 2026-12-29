import type { RememberedPeer } from '@altersend/core'

export function isPairedDevice(peers: RememberedPeer[], devicePubkey: string): boolean {
  const key = devicePubkey.toLowerCase()
  return peers.some((peer) => peer.remoteDevicePubkey.toLowerCase() === key)
}
