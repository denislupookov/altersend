import type { SeedExpiryDays } from '@altersend/core'
import { create } from 'zustand'
import { activeSavedLinks, isSavedLink, type SavedLink } from './savedLink'
import {
  getKeepOnline,
  initialLinksState,
  type AccountSnapshot,
  type KeepOnlineState,
  type LinkFailure,
  type LinksState,
  type LinkUpload,
  type PlanSpace
} from './linkState'

export interface LinksStorage {
  read: () => string | null
  write: (value: string) => void
}

type SavedState = Pick<LinksState, 'links' | 'account' | 'planSpace'>

const NOTHING_SAVED: SavedState = { links: [], account: null, planSpace: null }
const LONGEST_EXPIRY_WAIT_MS = 60 * 60 * 1000

let storage: LinksStorage | null = null
let expiryTimer: ReturnType<typeof setTimeout> | null = null

export const useLinksStore = create<LinksState>()(() => initialLinksState)

function isSnapshot(value: unknown): value is AccountSnapshot {
  if (typeof value !== 'object' || value === null) return false
  const account = value as Record<keyof AccountSnapshot, unknown>
  return (
    Array.isArray(account.links) &&
    Array.isArray(account.uploads) &&
    typeof account.used === 'number' &&
    typeof account.limit === 'number' &&
    typeof account.syncedAt === 'number'
  )
}

function isPlanSpace(value: unknown): value is PlanSpace {
  if (typeof value !== 'object' || value === null) return false
  return Object.values(value).every((size) => typeof size === 'number')
}

export function parseSavedState(raw: string | null): SavedState {
  if (!raw) return NOTHING_SAVED
  try {
    const parsed = JSON.parse(raw) as Partial<Record<keyof SavedState, unknown>> | null
    return {
      links: Array.isArray(parsed?.links) ? parsed.links.filter(isSavedLink) : [],
      account: isSnapshot(parsed?.account) ? parsed.account : null,
      planSpace: isPlanSpace(parsed?.planSpace) ? parsed.planSpace : null
    }
  } catch {
    return NOTHING_SAVED
  }
}

function dropExpiredLinks(): void {
  save({ links: activeSavedLinks(useLinksStore.getState().links) })
}

function watchNextExpiry(): void {
  if (expiryTimer) clearTimeout(expiryTimer)
  const now = Date.now()
  const { links, account } = useLinksStore.getState()
  const waits = [...links, ...(account?.links ?? [])]
    .map(({ expiresAt }) => expiresAt - now)
    .filter((wait) => wait > 0)
  expiryTimer =
    waits.length > 0
      ? setTimeout(dropExpiredLinks, Math.min(LONGEST_EXPIRY_WAIT_MS, ...waits))
      : null
}

export function bindLinksStorage(port: LinksStorage): void {
  storage = port
  const { links, account, planSpace } = parseSavedState(port.read())
  useLinksStore.setState({
    links: activeSavedLinks(links),
    account,
    isAccountStale: true,
    planSpace,
    isPlanSpaceStale: true
  })
  watchNextExpiry()
}

function save(changes: Partial<SavedState>): void {
  useLinksStore.setState(changes)
  const { links, account, planSpace } = useLinksStore.getState()
  storage?.write(JSON.stringify({ links, account, planSpace } satisfies SavedState))
  watchNextExpiry()
}

function linksExcept(topic: string): SavedLink[] {
  return activeSavedLinks(useLinksStore.getState().links).filter((link) => link.topic !== topic)
}

export function rememberLink(link: SavedLink): void {
  save({ links: [link, ...linksExcept(link.topic)] })
}

export function forgetLink(topic: string): void {
  save({ links: linksExcept(topic) })
}

export function saveAccount(account: AccountSnapshot | null, checkedAt = Date.now()): void {
  save({ account })
  useLinksStore.setState({
    isAccountStale: false,
    accountLoad: 'idle',
    accountCheckedAt: checkedAt
  })
}

export function savePlanSpace(planSpace: PlanSpace): void {
  save({ planSpace })
  useLinksStore.setState({ isPlanSpaceStale: false })
}

export function putUpload(upload: LinkUpload): void {
  useLinksStore.setState(({ uploads }) => ({ uploads: { ...uploads, [upload.topic]: upload } }))
}

export function changeUpload(topic: string, changes: Partial<LinkUpload>): void {
  const upload = useLinksStore.getState().uploads[topic]
  if (upload) putUpload({ ...upload, ...changes })
}

export function reportUpload(topic: string, changes: Partial<LinkUpload>): void {
  if (useLinksStore.getState().uploads[topic]?.phase !== 'paused') changeUpload(topic, changes)
}

export function removeUpload(topic: string): void {
  useLinksStore.setState(({ uploads }) => ({
    uploads: Object.fromEntries(Object.entries(uploads).filter(([key]) => key !== topic))
  }))
}

export function setLinkFailure(topic: string, failure: LinkFailure | null): void {
  useLinksStore.setState(({ failures }) => {
    const others = Object.fromEntries(Object.entries(failures).filter(([key]) => key !== topic))
    return { failures: failure ? { ...others, [topic]: failure } : others }
  })
}

export function clearSpaceFailures(): void {
  useLinksStore.setState(({ failures }) => ({
    failures: Object.fromEntries(
      Object.entries(failures).filter(([, failure]) => failure !== 'overQuota')
    )
  }))
}

export function chooseDays(topic: string, days: SeedExpiryDays): void {
  useLinksStore.setState(({ chosenDays }) => ({ chosenDays: { ...chosenDays, [topic]: days } }))
}

export function setDeleting(id: string, isDeleting: boolean): void {
  useLinksStore.setState(({ deleting }) => {
    const others = deleting.filter((other) => other !== id)
    return { deleting: isDeleting ? [...others, id] : others }
  })
}

export function readKeepOnline(topic: string): KeepOnlineState {
  return getKeepOnline(useLinksStore.getState(), topic)
}
