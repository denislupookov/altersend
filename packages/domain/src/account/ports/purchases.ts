import type { PlanChoice, PlanOffer, PlanTier } from '../core'

export type PurchaseOutcome = 'bought' | 'owned' | 'pending' | 'cancelled'

export interface PurchaseAdapter {
  available(): Promise<boolean>
  offers(): Promise<PlanOffer[]>
  managementUrl(): Promise<string | null>
  identify(code: string): Promise<void>
  buy(choice: PlanChoice, current?: PlanTier): Promise<PurchaseOutcome>
  restore(): Promise<boolean>
}
