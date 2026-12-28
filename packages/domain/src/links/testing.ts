import type { SeedSummary } from '@altersend/core'
import type { AccountSnapshot, LinkUpload } from './linkState'
import type { SavedLink } from './savedLink'

export const TOPIC = 'b'.repeat(64)
export const OTHER = 'c'.repeat(64)
export const DAY_MS = 86_400_000

const summary: SeedSummary = {
  name: 'a.mov',
  moreCount: 0,
  fileCount: 1,
  textCount: 0,
  totalSize: 1000
}

export const savedLink = (changes: Partial<SavedLink> = {}): SavedLink => ({
  ...summary,
  topic: TOPIC,
  expiresAt: Date.now() + DAY_MS,
  savedAt: 1,
  ...changes
})

export const linkUpload = (changes: Partial<LinkUpload> = {}): LinkUpload => ({
  topic: TOPIC,
  summary,
  phase: 'uploading',
  bytesTransferred: 460,
  totalBytes: 1000,
  ...changes
})

export const accountSnapshot = (changes: Partial<AccountSnapshot> = {}): AccountSnapshot => ({
  links: [],
  uploads: [],
  used: 0,
  limit: 10_000,
  syncedAt: Date.now(),
  ...changes
})
