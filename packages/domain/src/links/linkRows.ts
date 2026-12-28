import type { SeedSummary } from '@altersend/core'
import { uploadPercent, type AccountSnapshot, type LinksState, type UploadPhase } from './linkState'
import type { SavedLink } from './savedLink'

export interface LinkRowUpload {
  phase: UploadPhase
  percent: number
}

export interface LinkRow {
  id: string
  topic: string | null
  summary: SeedSummary | null
  size: number
  endsAt: number
  upload: LinkRowUpload | null
  isElsewhere: boolean
  isDeleting: boolean
}

type RowsInput = Pick<LinksState, 'links' | 'uploads' | 'deleting' | 'account'>

function isDeletedElsewhere(link: SavedLink, account: AccountSnapshot | null): boolean {
  if (!account || link.savedAt >= account.syncedAt) return false
  return account.links.every(({ topic }) => topic !== link.topic)
}

export function buildLinkRows(
  { links, uploads, deleting, account }: RowsInput,
  now: number = Date.now()
): LinkRow[] {
  const isDeleting = (id: string) => deleting.includes(id)

  const uploading = Object.values(uploads).map(
    (upload): LinkRow => ({
      id: upload.topic,
      topic: upload.topic,
      summary: upload.summary,
      size: upload.summary.totalSize,
      endsAt: 0,
      upload: { phase: upload.phase, percent: uploadPercent(upload) },
      isElsewhere: false,
      isDeleting: isDeleting(upload.topic)
    })
  )

  const uploadingElsewhere = (account?.uploads ?? [])
    .filter(({ topic, holdEndsAt }) => topic === null && holdEndsAt > now)
    .map(
      (upload): LinkRow => ({
        id: upload.discoveryKey,
        topic: null,
        summary: null,
        size: upload.bytes,
        endsAt: upload.holdEndsAt,
        upload: { phase: upload.active ? 'uploading' : 'paused', percent: 0 },
        isElsewhere: true,
        isDeleting: isDeleting(upload.discoveryKey)
      })
    )

  const online = links
    .filter((link) => link.expiresAt > now && !isDeletedElsewhere(link, account))
    .map(
      (link): LinkRow => ({
        id: link.topic,
        topic: link.topic,
        summary: link,
        size: link.totalSize,
        endsAt: link.expiresAt,
        upload: null,
        isElsewhere: false,
        isDeleting: isDeleting(link.topic)
      })
    )

  const onlineElsewhere = (account?.links ?? [])
    .filter(({ topic, expiresAt }) => topic === null && expiresAt > now)
    .map(
      (link): LinkRow => ({
        id: link.discoveryKey,
        topic: null,
        summary: null,
        size: link.bytes,
        endsAt: link.expiresAt,
        upload: null,
        isElsewhere: true,
        isDeleting: isDeleting(link.discoveryKey)
      })
    )

  return [...uploading, ...uploadingElsewhere, ...online, ...onlineElsewhere]
}

export function isRowOnline(row: LinkRow): boolean {
  return row.upload === null
}
