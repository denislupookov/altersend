export interface PaywallRequest {
  isUpgrade?: boolean
  onClose?: () => void
  onUpgraded?: () => void
}

type Listener = (request: PaywallRequest) => void

const listeners = new Set<Listener>()

export function openPaywall(request: PaywallRequest = {}): void {
  for (const listener of listeners) listener(request)
}

export function subscribeOpenPaywall(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
