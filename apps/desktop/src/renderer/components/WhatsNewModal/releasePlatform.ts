import type { ReleasePlatform } from '@altersend/domain'
import { bridgeApi } from '../../api/bridgeApi'

export function releasePlatform(): ReleasePlatform {
  return bridgeApi.platform() === 'darwin' ? 'mac' : 'pc'
}
