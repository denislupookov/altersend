import type { SeedSummary } from '@altersend/core'
import type { Translate } from '../i18n'
import { formatItemsCount } from '../format'
import { groupSelectedFiles, type SelectedRow } from '../send/draftModel'
import type { SelectedFile } from '../send/draftTypes'

export interface SavedLink extends SeedSummary {
  topic: string
  expiresAt: number
  savedAt: number
}

function rowName(row: SelectedRow | undefined): string | null {
  if (!row) return null
  return row.kind === 'folder' ? row.name : row.file.name
}

export function summarizeLink(items: SelectedFile[]): SeedSummary {
  const files = items.filter((item) => item.kind !== 'text')
  const textCount = items.length - files.length
  const rows = groupSelectedFiles(files)

  return {
    name: rowName(rows[0]),
    moreCount: rows.length > 0 ? rows.length - 1 + textCount : 0,
    fileCount: files.length,
    textCount,
    totalSize: files.reduce((sum, file) => sum + (file.size ?? 0), 0)
  }
}

export function linkLabel(summary: SeedSummary, t: Translate): string {
  if (summary.name === null) return formatItemsCount(summary.fileCount, summary.textCount, t)
  if (summary.moreCount === 0) return summary.name
  return t('send:links.nameAndMore', { name: summary.name, count: summary.moreCount })
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function isSavedLink(value: unknown): value is SavedLink {
  if (typeof value !== 'object' || value === null) return false
  const link = value as Record<keyof SavedLink, unknown>
  return (
    typeof link.topic === 'string' &&
    (link.name === null || typeof link.name === 'string') &&
    isCount(link.moreCount) &&
    isCount(link.fileCount) &&
    isCount(link.textCount) &&
    isCount(link.totalSize) &&
    isCount(link.expiresAt) &&
    isCount(link.savedAt)
  )
}

export function activeSavedLinks(links: SavedLink[], now: number = Date.now()): SavedLink[] {
  return links.filter((link) => link.expiresAt > now)
}
