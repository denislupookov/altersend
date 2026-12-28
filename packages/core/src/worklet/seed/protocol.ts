export const SEED_PROTOCOL = 'altersend/seed/3'

export const MANIFEST_BLOB_ID = 'manifest'

export const MAX_MANIFEST_BYTES = 64 * 1024 * 1024

export const SEED_EXPIRY_DAYS = [1, 7] as const

export type SeedExpiryDays = (typeof SEED_EXPIRY_DAYS)[number]

export const DEFAULT_SEED_EXPIRY_DAYS: SeedExpiryDays = 7

export const SEED_HOLD_MS = 24 * 60 * 60 * 1000

interface SeedBlob {
  id: string
  size: number
}

interface SeedRequest {
  type: 'seed-request'
  discoveryKey: string
  token: string | null
  uploadId: string
  expiresInDays: SeedExpiryDays
  blobs: SeedBlob[]
}

interface SeedManifestNotice {
  type: 'seed-manifest'
  size: number
}

export type SeedRemovalType = 'seed-delete' | 'seed-discard'

interface SeedRemoval {
  type: SeedRemovalType
  discoveryKey: string
  token: string | null
}

interface SeedList {
  type: 'seed-list'
  token: string | null
}

interface SeedPlansRequest {
  type: 'seed-plans'
}

export type SeedCommand =
  | SeedRequest
  | SeedManifestNotice
  | SeedRemoval
  | SeedList
  | SeedPlansRequest

export type PlanLimits = Record<string, number>

export interface StoredShare {
  discoveryKey: string
  uploadId: string
  bytes: number
  expiresAt: number
}

export interface UnfinishedShare {
  discoveryKey: string
  bytes: number
  receivedBytes: number
  holdEndsAt: number
  active: boolean
}

export interface SeedShares {
  type: 'seed-shares'
  shares: StoredShare[]
  uploads: UnfinishedShare[]
  used: number
  limit: number
}

export type SeedRejectCode = 'invalid' | 'not-pro' | 'over-quota' | 'failed'

export type SeedReply =
  | {
      type: 'seed-accepted'
      servingKey?: string
      finished: string[]
      receivedBytes: number
      expiresAt?: number
    }
  | { type: 'seed-stored'; discoveryKey: string; expiresAt: number }
  | { type: 'seed-deleted'; discoveryKey: string }
  | { type: 'seed-discarded'; discoveryKey: string }
  | SeedShares
  | { type: 'seed-plans'; limits: PlanLimits }
  | { type: 'seed-rejected'; code: SeedRejectCode; reason: string }

export type SeedReplyType = SeedReply['type']
