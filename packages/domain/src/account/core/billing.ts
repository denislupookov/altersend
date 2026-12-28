export type BillingPlan = 'monthly' | 'yearly'

export type PaymentProvider = 'stripe' | 'revenuecat'

export type PlanTier = 'pro' | 'max'

export interface SubscriptionBilling {
  provider: PaymentProvider | null
  cancelling: boolean
  endsAt: string | null
  interval?: 'month' | 'year' | null
}

export interface PlanChoice {
  tier: PlanTier
  plan: BillingPlan
}

export const BILLING_PLANS: BillingPlan[] = ['monthly', 'yearly']

export const PLAN_TIERS: PlanTier[] = ['pro', 'max']

export const PLAN_NAME: Record<PlanTier, string> = { pro: 'Pro', max: 'Max' }

export function toPlanTier(value: unknown): PlanTier {
  return value === 'max' ? 'max' : 'pro'
}
