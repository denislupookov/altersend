import type { AccountState } from '../core'
import type { AccountStatus } from '../transport'

export function accountFrom(code: string, status: AccountStatus | null): AccountState {
  return {
    code,
    validUntil: status?.validUntil ?? null,
    provider: status?.provider,
    tier: status?.tier
  }
}
