import { formatFileSize } from '../format'

export interface PushDirectoryStrings {
  channel: string
  body: string
  bodyNoSize: string
  bodyUnknown: string
}

export interface PushDirectoryLabels {
  files: string[]
  texts: string[]
  items: string[]
}

export interface PushDirectoryDevice {
  name: string
  key: string
}

export interface PushDirectory {
  version: number
  strings: PushDirectoryStrings
  labels: PushDirectoryLabels
  devices: Record<string, PushDirectoryDevice>
}

export interface PushInviteCounts {
  fileCount: number
  textCount: number
  totalSize: number
}

export interface PushInviteText {
  title: string
  body: string
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDevice(value: unknown): value is PushDirectoryDevice {
  return isRecord(value) && typeof value.name === 'string' && typeof value.key === 'string'
}

export function isPushDirectory(value: unknown): value is PushDirectory {
  if (!isRecord(value) || !isRecord(value.strings) || !isRecord(value.labels)) return false
  if (!isRecord(value.devices) || !Object.values(value.devices).every(isDevice)) return false
  const { strings, labels } = value
  return (
    ['channel', 'body', 'bodyNoSize', 'bodyUnknown'].every(
      (key) => typeof strings[key] === 'string'
    ) && ['files', 'texts', 'items'].every((key) => isStringArray(labels[key]))
  )
}

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0
}

export function parseInviteCounts(json: string | null): PushInviteCounts | null {
  if (!json) return null
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>
    if (parsed.type !== 'invite') return null
    return {
      fileCount: asCount(parsed.fileCount),
      textCount: asCount(parsed.textCount),
      totalSize: asCount(parsed.totalSize)
    }
  } catch {
    return null
  }
}

function labelAt(labels: string[], count: number): string | null {
  return count > 0 && count < labels.length ? labels[count] : null
}

function itemsLabel(counts: PushInviteCounts, labels: PushDirectoryLabels): string | null {
  if (counts.fileCount > 0 && counts.textCount > 0) {
    return labelAt(labels.items, counts.fileCount + counts.textCount)
  }
  if (counts.textCount > 0) return labelAt(labels.texts, counts.textCount)
  return labelAt(labels.files, counts.fileCount)
}

function bodyFor(strings: PushDirectoryStrings, items: string, totalSize: number): string {
  if (totalSize <= 0) return strings.bodyNoSize.replace('{items}', items)
  return strings.body.replace('{items}', items).replace('{size}', formatFileSize(totalSize))
}

export function composeInviteText(
  directory: PushDirectory,
  deviceName: string,
  counts: PushInviteCounts | null
): PushInviteText {
  const items = counts ? itemsLabel(counts, directory.labels) : null
  if (!counts || !items) return { title: deviceName, body: directory.strings.bodyUnknown }
  return { title: deviceName, body: bodyFor(directory.strings, items, counts.totalSize) }
}
