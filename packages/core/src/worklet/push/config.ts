import b4a from 'b4a'
import { isValidHexKey } from '../transfer/utils'

let gatewayKeys: Uint8Array[] = []

export function configurePushGateways(keysHex: readonly string[]): void {
  gatewayKeys = keysHex.filter(isValidHexKey).map((key) => b4a.from(key, 'hex'))
}

export function pushGatewayKeys(): readonly Uint8Array[] {
  return gatewayKeys
}
