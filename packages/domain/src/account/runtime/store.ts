import { create } from 'zustand'
import type { PlanTier, SubscriptionBilling } from '../core'

interface SubscriptionState {
  active: boolean
  hasEnded: boolean
  tier: PlanTier
  billing: SubscriptionBilling
  tokenAppliedAt: number | null
}

const NO_BILLING: SubscriptionBilling = { provider: null, cancelling: false, endsAt: null }

const subscriptionStore = create<SubscriptionState>()(() => ({
  active: false,
  hasEnded: false,
  tier: 'pro',
  billing: NO_BILLING,
  tokenAppliedAt: null
}))

export const useSubscriptionStore = subscriptionStore

export function setSubscriptionActive(active: boolean, hasEnded: boolean = false): void {
  subscriptionStore.setState({ active, hasEnded: hasEnded && !active })
}

export function setSubscriptionTier(tier: PlanTier): void {
  subscriptionStore.setState({ tier })
}

export function setSubscriptionBilling(billing: SubscriptionBilling = NO_BILLING): void {
  subscriptionStore.setState({ billing })
}

export function markTokenApplied(): void {
  subscriptionStore.setState({ tokenAppliedAt: Date.now() })
}

export function isSubscriptionActive(): boolean {
  return subscriptionStore.getState().active
}
