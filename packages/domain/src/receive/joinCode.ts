import { webAppUrl } from '../constants/links'
import { formatFileSize, formatItemsCount } from '../format'
import type { Translate } from '../i18n'

const JOIN_LINK_PATTERN = /(?:^|[^a-f0-9])([a-f0-9]{64})(?![a-f0-9])/i
const LINK_EXPIRY_PATTERN = /[a-f0-9]{64}-([a-z0-9]{6,8})(?![a-z0-9])/i
const EXPIRY_RADIX = 36

export const JOIN_URL_SCHEME = 'altersend'

export interface JoinLink {
  topic: string
  expiresAt: number | null
}

export function buildJoinCode(topic: string, expiresAt: number | null): string {
  if (expiresAt === null) return topic
  return `${topic}-${Math.floor(expiresAt / 1000).toString(EXPIRY_RADIX)}`
}

export function buildJoinUrl(topic: string, expiresAt: number | null = null): string {
  return `${JOIN_URL_SCHEME}://join/${buildJoinCode(topic, expiresAt)}`
}

export function buildWebReceiveUrl(
  topic: string,
  baseUrl: string = webAppUrl,
  expiresAt: number | null = null
): string {
  let base = baseUrl || webAppUrl
  while (base.endsWith('/')) base = base.slice(0, -1)
  return `${base}/r#${buildJoinCode(topic, expiresAt)}`
}

export function extractLinkExpiry(value: string): number | null {
  const match = value.match(LINK_EXPIRY_PATTERN)
  if (!match) return null
  const expiresAt = parseInt(match[1], EXPIRY_RADIX) * 1000
  return Number.isSafeInteger(expiresAt) ? expiresAt : null
}

export function parseJoinLink(value: string): JoinLink | null {
  if (isPairUrl(value)) return null
  const match = value.match(JOIN_LINK_PATTERN)
  if (!match) return null
  return { topic: match[1].toLowerCase(), expiresAt: extractLinkExpiry(value) }
}

export function buildPairUrl(topic: string): string {
  return `${JOIN_URL_SCHEME}://pair/${topic}`
}

export function isPairUrl(value: string): boolean {
  return value.includes('://pair/')
}

export function extractJoinCode(value: string): string | null {
  const trimmedValue = value.trim()

  if (!trimmedValue) {
    return null
  }

  const match = trimmedValue.match(/[a-fA-F0-9]{64}/)

  return match ? match[0].toLowerCase() : null
}

export interface ShareInviteInput {
  link: string
  fileCount: number
  textCount: number
  totalSize: number
}

export function buildShareInvite(t: Translate, input: ShareInviteInput): string {
  const items = formatItemsCount(input.fileCount, input.textCount, t)
  const summary = input.totalSize > 0 ? `${items} (${formatFileSize(input.totalSize)})` : items
  return t('send:connection.shareMessage', { items: summary, link: input.link })
}
