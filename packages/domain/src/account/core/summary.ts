import { PLAN_NAME, type SubscriptionBilling } from './billing'
import type { TranslateFn } from './plans'

export interface SubscriptionPeriod {
  cancelling: boolean
  endsAt: string | null
  validUntil: string | null
}

function formatPeriodDay(value: string, language: string, now: Date): string {
  const date = new Date(value)
  const isThisYear = date.getFullYear() === now.getFullYear()
  return date.toLocaleDateString(language, {
    month: 'short',
    day: 'numeric',
    year: isThisYear ? undefined : 'numeric'
  })
}

export function subscriptionPeriod(
  { cancelling, endsAt, validUntil }: SubscriptionPeriod,
  t: TranslateFn,
  language: string,
  now: Date = new Date()
): string | undefined {
  if (cancelling && endsAt) {
    return t('settings:account.endsOn', { date: formatPeriodDay(endsAt, language, now) })
  }
  if (!validUntil) return undefined
  return t('settings:account.runsUntil', { date: formatPeriodDay(validUntil, language, now) })
}

export function upgradeNote(
  { cancelling, endsAt, interval }: Omit<SubscriptionBilling, 'provider'>,
  t: TranslateFn,
  language: string,
  now: Date = new Date()
): string | null {
  const plan = PLAN_NAME.max
  if (cancelling && endsAt) {
    const date = formatPeriodDay(endsAt, language, now)
    return t('settings:account.upgradeAfterEnd', { current: PLAN_NAME.pro, plan, date })
  }
  return interval === 'year' ? t('settings:account.upgradeYearlyOnly', { plan }) : null
}
