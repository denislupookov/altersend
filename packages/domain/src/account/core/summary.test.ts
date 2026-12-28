import { describe, expect, it } from 'vitest'
import { subscriptionPeriod, upgradeNote } from './summary'

const NOW = new Date('2026-12-24T12:00:00')
const t = (key: string, options?: Record<string, unknown>) => `${key} ${options?.date}`
const period = (input: Partial<Parameters<typeof subscriptionPeriod>[0]>) =>
  subscriptionPeriod(
    { cancelling: false, endsAt: null, validUntil: null, ...input },
    t,
    'en-US',
    NOW
  )

describe('subscriptionPeriod', () => {
  it('says until when Pro runs, without the year when it is this year', () => {
    expect(period({ validUntil: '2026-12-29T12:00:00' })).toBe('settings:account.runsUntil Dec 29')
  })

  it('adds the year when it is a later one', () => {
    expect(period({ validUntil: '2027-07-24T12:00:00' })).toBe(
      'settings:account.runsUntil Jul 24, 2027'
    )
  })

  it('says when a cancelled subscription ends', () => {
    expect(
      period({
        cancelling: true,
        endsAt: '2027-01-02T12:00:00',
        validUntil: '2027-01-05T12:00:00'
      })
    ).toBe('settings:account.endsOn Jan 2, 2027')
  })

  it('falls back to the paid period when the end is unknown', () => {
    expect(period({ cancelling: true, validUntil: '2027-01-05T12:00:00' })).toBe(
      'settings:account.runsUntil Jan 5, 2027'
    )
  })

  it('says nothing when no date is known', () => {
    expect(period({})).toBeUndefined()
  })
})

describe('upgradeNote', () => {
  const RUNNING = { cancelling: false, endsAt: '2027-01-02T12:00:00' }
  const say = (key: string, values?: Record<string, unknown>) =>
    [key, ...Object.values(values ?? {})].join(' ')
  const note = (input: Partial<Parameters<typeof upgradeNote>[0]>) =>
    upgradeNote({ ...RUNNING, ...input }, say, 'en-US', NOW)

  it('has nothing to say to someone who pays monthly', () => {
    expect(note({ interval: 'month' })).toBeNull()
    expect(note({})).toBeNull()
  })

  it('explains the yearly plan to someone who pays yearly', () => {
    expect(note({ interval: 'year' })).toBe('settings:account.upgradeYearlyOnly Max')
  })

  it('says when a cancelled plan ends, however it is paid', () => {
    const text = 'settings:account.upgradeAfterEnd Pro Max Jan 2, 2027'
    expect(note({ cancelling: true, interval: 'month' })).toBe(text)
    expect(note({ cancelling: true, interval: 'year' })).toBe(text)
  })
})
