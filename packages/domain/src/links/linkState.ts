import type { SeedAccount, SeedExpiryDays, SeedFailure, SeedSummary } from '@altersend/core'
import type { PlanTier } from '../account/core'
import type { SavedLink } from './savedLink'

export type UploadPhase = 'uploading' | 'waiting' | 'paused'

export interface LinkUpload {
  topic: string
  summary: SeedSummary
  phase: UploadPhase
  bytesTransferred: number
  totalBytes: number
}

export type LinkFailure = 'notPro' | 'overQuota' | 'uploadFailed' | 'deleteFailed'

export interface AccountSnapshot extends SeedAccount {
  syncedAt: number
}

export type AccountLoad = 'idle' | 'loading' | 'failed'

export type PlanSpace = Partial<Record<PlanTier, number>>

export interface LinksState {
  links: SavedLink[]
  uploads: Record<string, LinkUpload>
  failures: Record<string, LinkFailure>
  chosenDays: Record<string, SeedExpiryDays>
  deleting: string[]
  account: AccountSnapshot | null
  isAccountStale: boolean
  accountLoad: AccountLoad
  accountCheckedAt: number
  planSpace: PlanSpace | null
  isPlanSpaceStale: boolean
}

export const initialLinksState: LinksState = {
  links: [],
  uploads: {},
  failures: {},
  chosenDays: {},
  deleting: [],
  account: null,
  isAccountStale: false,
  accountLoad: 'idle',
  accountCheckedAt: 0,
  planSpace: null,
  isPlanSpaceStale: true
}

export type KeepOnlinePhase = 'off' | UploadPhase | 'online' | 'deleting'

export interface KeepOnlineState {
  phase: KeepOnlinePhase
  percent: number
  expiresAt: number | null
  failure: LinkFailure | null
}

const FAILURES: Partial<Record<SeedFailure, LinkFailure>> = {
  'not-pro': 'notPro',
  'over-quota': 'overQuota'
}

export function uploadFailure(reason: SeedFailure): LinkFailure | null {
  if (reason === 'paused' || reason === 'cancelled') return null
  return FAILURES[reason] ?? 'uploadFailed'
}

export function getAccountLoad({ account, accountLoad }: LinksState): AccountLoad {
  return account ? 'idle' : accountLoad
}

const LAST_PERCENT = 99

export function uploadPercent({ bytesTransferred, totalBytes }: LinkUpload): number {
  if (totalBytes === 0) return 0
  return Math.min(LAST_PERCENT, Math.floor((bytesTransferred / totalBytes) * 100))
}

export function getKeepOnline(state: LinksState, topic: string, now = Date.now()): KeepOnlineState {
  const failure = state.failures[topic] ?? null
  const upload = state.uploads[topic]
  if (upload) {
    return { phase: upload.phase, percent: uploadPercent(upload), expiresAt: null, failure }
  }
  const link = state.links.find((saved) => saved.topic === topic && saved.expiresAt > now)
  if (!link) return { phase: 'off', percent: 0, expiresAt: null, failure }
  const phase = state.deleting.includes(topic) ? 'deleting' : 'online'
  return { phase, percent: 100, expiresAt: link.expiresAt, failure }
}

export function isUploading(phase: KeepOnlinePhase): boolean {
  return phase === 'uploading' || phase === 'waiting'
}

export function isLinkOnline(phase: KeepOnlinePhase): boolean {
  return phase === 'online' || phase === 'deleting'
}
