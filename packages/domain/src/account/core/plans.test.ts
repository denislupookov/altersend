import { describe, expect, it } from 'vitest'
import { paywallText, planBenefits, pricesFrom, tierRows } from './plans'

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key} ${Object.values(values).join(' ')}` : key

const PRO = [
  { tier: 'pro', plan: 'monthly', price: '$1' },
  { tier: 'pro', plan: 'yearly', price: '$10' }
] as const
const MAX = { tier: 'max', plan: 'monthly', price: '$2' } as const

describe('tierRows', () => {
  it('shows only Pro until the bigger plan is on sale', () => {
    const rows = tierRows(t, {
      offers: pricesFrom([...PRO]),
      plan: 'yearly',
      space: { pro: '5 GB', max: '50 GB' },
      current: null
    })
    expect(rows).toEqual([
      {
        tier: 'pro',
        name: 'Pro',
        note: 'settings:account.spaceForLinks 5 GB',
        price: '$10',
        period: 'settings:account.perYear',
        isCurrent: false
      }
    ])
  })

  it('marks the plan someone already has', () => {
    const rows = tierRows(t, {
      offers: pricesFrom([...PRO, MAX]),
      plan: 'monthly',
      space: {},
      current: 'pro'
    })
    expect(rows.map(({ tier, note, isCurrent }) => ({ tier, note, isCurrent }))).toEqual([
      { tier: 'pro', note: 'send:keepOnline.yourPlan', isCurrent: true },
      { tier: 'max', note: null, isCurrent: false }
    ])
  })

  it('still shows Pro when no price could be loaded', () => {
    const rows = tierRows(t, { offers: {}, plan: 'monthly', space: {}, current: null })
    expect(rows.map(({ tier, price }) => [tier, price])).toEqual([['pro', null]])
  })
})

describe('planBenefits', () => {
  const space = { pro: '5 GB', max: '50 GB' }

  it('starts each plan with its own space', () => {
    expect(planBenefits(t, 'pro', space)[0]).toBe('send:keepOnline.proSpace 5 GB')
    expect(planBenefits(t, 'max', space)[0]).toBe('send:keepOnline.proSpace 50 GB')
  })

  it('lists for the bigger plan only what it adds to Pro', () => {
    expect(planBenefits(t, 'max', space)).toEqual([
      'send:keepOnline.proSpace 50 GB',
      'settings:account.benefitBigFiles 50 GB',
      'settings:account.benefitAllOf Pro'
    ])
  })

  it('leaves sizes out when they are not known', () => {
    expect(planBenefits(t, 'max', {})).toEqual([
      'settings:account.benefitKeepOnline',
      'settings:account.benefitAllOf Pro'
    ])
  })
})

describe('paywallText', () => {
  it('names the chosen plan and says when it is an upgrade', () => {
    expect(paywallText(t, 'pro', false).button).toBe('settings:account.getPlan Pro')
    expect(paywallText(t, 'max', true)).toEqual({
      title: 'settings:account.unlockPlan Max',
      lead: 'settings:account.maxLead',
      button: 'settings:account.upgradeToPlan Max'
    })
  })
})
