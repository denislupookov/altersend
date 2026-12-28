import { WEB_LINK_MAX_LABEL } from '../../constants/transfer'
import {
  BILLING_PLANS,
  PLAN_NAME,
  PLAN_TIERS,
  type BillingPlan,
  type PlanChoice,
  type PlanTier
} from './billing'

export type TranslateFn = (key: string, values?: Record<string, string | number>) => string

export interface PlanOffer extends PlanChoice {
  price: string
}

export type PlanPrices = Partial<Record<BillingPlan, string>>

export type TierPrices = Partial<Record<PlanTier, PlanPrices>>

export type TierSpace = Partial<Record<PlanTier, string>>

export function pricesFrom(offers: PlanOffer[]): TierPrices {
  const prices: TierPrices = {}
  for (const { tier, plan, price } of offers) prices[tier] = { ...prices[tier], [plan]: price }
  return prices
}

const PLAN_LABEL_KEY: Record<BillingPlan, string> = {
  monthly: 'settings:account.planMonthly',
  yearly: 'settings:account.planYearly'
}

const PLAN_CAPTION_KEY: Record<BillingPlan, string> = {
  monthly: 'settings:account.billedMonthly',
  yearly: 'settings:account.billedYearly'
}

const PLAN_PERIOD_KEY: Record<BillingPlan, string> = {
  monthly: 'settings:account.perMonth',
  yearly: 'settings:account.perYear'
}

export interface PlanRow {
  plan: BillingPlan
  title: string
  caption: string
  price: string | null
}

export function planRows(t: TranslateFn, prices?: PlanPrices): PlanRow[] {
  return BILLING_PLANS.map((plan) => ({
    plan,
    title: t(PLAN_LABEL_KEY[plan]),
    caption: t(PLAN_CAPTION_KEY[plan]),
    price: prices?.[plan] ?? null
  }))
}

export interface TierRow {
  tier: PlanTier
  name: string
  note: string | null
  price: string | null
  period: string
  isCurrent: boolean
}

interface TierRowOptions {
  offers: TierPrices
  plan: BillingPlan
  space: TierSpace
  current: PlanTier | null
}

export function tierRows(
  t: TranslateFn,
  { offers, plan, space, current }: TierRowOptions
): TierRow[] {
  const noteFor = (tier: PlanTier): string | null => {
    if (tier === current) return t('send:keepOnline.yourPlan')
    const size = space[tier]
    return size ? t('settings:account.spaceForLinks', { size }) : null
  }

  return PLAN_TIERS.filter((tier) => tier === 'pro' || offers[tier]).map((tier) => ({
    tier,
    name: PLAN_NAME[tier],
    note: noteFor(tier),
    price: offers[tier]?.[plan] ?? null,
    period: t(PLAN_PERIOD_KEY[plan]),
    isCurrent: tier === current
  }))
}

export function planBenefits(t: TranslateFn, tier: PlanTier, space: TierSpace): string[] {
  const size = space[tier]
  const keepOnline = size
    ? t('send:keepOnline.proSpace', { size })
    : t('settings:account.benefitKeepOnline')

  if (tier === 'max') {
    const bigFiles = size ? [t('settings:account.benefitBigFiles', { size })] : []
    return [keepOnline, ...bigFiles, t('settings:account.benefitAllOf', { plan: PLAN_NAME.pro })]
  }

  return [
    keepOnline,
    t('settings:account.benefitRelay'),
    t('settings:account.benefitWebLinks', { limit: WEB_LINK_MAX_LABEL }),
    t('settings:account.featurePriority'),
    t('settings:account.benefitDirectFree')
  ]
}

export interface PaywallText {
  title: string
  lead: string
  button: string
}

export function paywallText(t: TranslateFn, tier: PlanTier, isUpgrade: boolean): PaywallText {
  const plan = PLAN_NAME[tier]
  return {
    title: t('settings:account.unlockPlan', { plan }),
    lead: t(tier === 'max' ? 'settings:account.maxLead' : 'settings:account.paywallLead'),
    button: t(isUpgrade ? 'settings:account.upgradeToPlan' : 'settings:account.getPlan', { plan })
  }
}

export function planTitle(tier: PlanTier): string {
  return `AlterSend ${PLAN_NAME[tier]}`
}
