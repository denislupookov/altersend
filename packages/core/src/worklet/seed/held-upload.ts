import type { TransferOffer } from '../transfer/control-channel'
import { SEED_HOLD_MS, type SeedExpiryDays } from './protocol'

export interface HeldFile {
  id: string
  path: string
  size: number
  modifiedAt: number
  isTemporary: boolean
}

export interface SeedSummary {
  name: string | null
  moreCount: number
  fileCount: number
  textCount: number
  totalSize: number
}

export interface HeldUpload {
  topic: string
  transferId: string
  uploadId: string
  salt: string
  expiresInDays: SeedExpiryDays
  offers: TransferOffer[]
  files: HeldFile[]
  summary: SeedSummary
  wasAccepted: boolean
  sentBytes: number
  lastSentAt: number
}

export function holdEndsAt(upload: HeldUpload): number {
  return upload.lastSentAt + SEED_HOLD_MS
}

export function uploadSize(upload: HeldUpload): number {
  return upload.files.reduce((total, file) => total + file.size, 0)
}

export function isHeldUpload(value: unknown): value is HeldUpload {
  if (!value || typeof value !== 'object') return false
  const upload = value as Record<keyof HeldUpload, unknown>
  return (
    typeof upload.topic === 'string' &&
    typeof upload.transferId === 'string' &&
    typeof upload.uploadId === 'string' &&
    typeof upload.salt === 'string' &&
    Array.isArray(upload.offers) &&
    Array.isArray(upload.files) &&
    typeof upload.summary === 'object' &&
    typeof upload.wasAccepted === 'boolean' &&
    typeof upload.sentBytes === 'number' &&
    typeof upload.lastSentAt === 'number'
  )
}
