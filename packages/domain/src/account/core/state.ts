import type { BillingPlan, PaymentProvider, PlanTier } from './billing'

export type AccountPhase =
  | 'paywall'
  | 'entering'
  | 'waiting'
  | 'approval'
  | 'success'
  | 'active'
  | 'ended'

export type AccountError =
  | 'failed'
  | 'unknownCode'
  | 'offline'
  | 'server'
  | 'timedOut'
  | 'nothingToRestore'
  | 'restoreNotMoved'
  | 'expiredCode'
  | 'awaitingApproval'

const ERROR_KEY: Record<AccountError, string> = {
  failed: 'settings:account.failed',
  unknownCode: 'settings:account.unknownCode',
  offline: 'settings:account.offline',
  server: 'settings:account.serverError',
  timedOut: 'settings:account.timedOut',
  nothingToRestore: 'settings:account.nothingToRestore',
  restoreNotMoved: 'settings:account.restoreNotMoved',
  expiredCode: 'settings:account.expiredCode',
  awaitingApproval: 'settings:account.approvalTitle'
}

export function accountErrorKey(error: AccountError | null): string | null {
  return error ? ERROR_KEY[error] : null
}

export interface AccountState {
  code: string
  validUntil: string | null
  provider?: PaymentProvider | null
  tier?: PlanTier
}

export interface AccountSession {
  phase: AccountPhase
  account: AccountState | null
  busy: boolean
  error: AccountError | null
  entry: string
  tier: PlanTier
  plan: BillingPlan
  rotated: boolean
}

export type AccountAction =
  | { type: 'entryChanged'; entry: string }
  | { type: 'planChosen'; plan: BillingPlan }
  | { type: 'tierChosen'; tier: PlanTier }
  | { type: 'started' }
  | { type: 'settled' }
  | { type: 'failed'; error: AccountError }
  | { type: 'errorCleared' }
  | { type: 'showEntry' }
  | { type: 'showPaywall' }
  | { type: 'upgrading'; account: AccountState }
  | { type: 'awaitingApproval'; account: AccountState }
  | { type: 'purchased'; account: AccountState; rotated?: boolean }
  | { type: 'activated'; account: AccountState }
  | { type: 'ended'; account: AccountState }
  | { type: 'subscriptionSynced'; active: boolean; hasEnded: boolean; tier: PlanTier }
  | { type: 'acknowledged' }
  | { type: 'forgotten' }

export const initialAccountSession: AccountSession = {
  phase: 'paywall',
  account: null,
  busy: false,
  error: null,
  entry: '',
  tier: 'pro',
  plan: 'monthly',
  rotated: false
}

function followSubscription(
  state: AccountSession,
  { active, hasEnded, tier }: Extract<AccountAction, { type: 'subscriptionSynced' }>
): AccountSession {
  if (!state.account) return state
  if (state.phase === 'active' && hasEnded) return { ...state, phase: 'ended' }
  if (!active || (state.phase !== 'active' && state.phase !== 'ended')) return state
  return { ...state, phase: 'active', account: { ...state.account, tier } }
}

export function accountReducer(state: AccountSession, action: AccountAction): AccountSession {
  switch (action.type) {
    case 'entryChanged':
      return { ...state, entry: action.entry, error: null }
    case 'planChosen':
      return { ...state, plan: action.plan }
    case 'tierChosen':
      return { ...state, tier: action.tier }
    case 'started':
      return { ...state, busy: true, error: null }
    case 'settled':
      return { ...state, busy: false }
    case 'failed':
      return { ...state, busy: false, error: action.error }
    case 'errorCleared':
      return { ...state, error: null }
    case 'showEntry':
      return { ...state, phase: 'entering', error: null, entry: '' }
    case 'showPaywall':
      return { ...state, phase: 'paywall', error: null }
    case 'upgrading':
      return { ...state, phase: 'waiting', account: action.account, error: null }
    case 'awaitingApproval':
      return { ...state, phase: 'approval', account: action.account, error: null }
    case 'purchased':
      return {
        ...state,
        phase: state.phase === 'active' ? 'active' : 'success',
        account: action.account,
        rotated: Boolean(action.rotated),
        error: null
      }
    case 'activated':
      return { ...state, phase: 'active', account: action.account, entry: '', error: null }
    case 'ended':
      return { ...state, phase: 'ended', account: action.account, error: null }
    case 'subscriptionSynced':
      return followSubscription(state, action)
    case 'acknowledged':
      return { ...state, phase: 'active' }
    case 'forgotten':
      return { ...initialAccountSession, plan: state.plan, tier: state.tier }
  }
}
