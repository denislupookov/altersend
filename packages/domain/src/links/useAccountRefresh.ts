import { useEffect } from 'react'
import { useSubscriptionStore } from '../account/runtime/store'
import { refreshLinkAccountIfStale } from './linkCommands'

export function useAccountRefresh(): void {
  const tokenAppliedAt = useSubscriptionStore((s) => s.tokenAppliedAt)

  useEffect(() => {
    if (tokenAppliedAt === null) return
    refreshLinkAccountIfStale().catch((error: unknown) =>
      console.warn('useAccountRefresh: account not refreshed', error)
    )
  }, [tokenAppliedAt])
}
