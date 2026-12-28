import { useCallback, useEffect, useState } from 'react'
import { PaywallFlow } from './PaywallFlow'
import { subscribeOpenPaywall, type PaywallRequest } from './paywallControl'

export function PaywallWindow() {
  const [request, setRequest] = useState<PaywallRequest | null>(null)

  useEffect(() => subscribeOpenPaywall(setRequest), [])

  const close = useCallback(() => {
    setRequest(null)
    request?.onClose?.()
  }, [request])

  if (!request) return null
  return (
    <PaywallFlow
      isUpgrade={request.isUpgrade ?? false}
      onClose={close}
      onUpgraded={request.onUpgraded}
    />
  )
}
