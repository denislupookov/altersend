import type { Translate } from '../i18n'

export type LinkEnd = 'expired' | 'gone'

export interface LinkEndCopy {
  title: string
  description: string
}

export function hasLinkExpired(
  linkExpiresAt: number | null,
  now: number = Date.now()
): linkExpiresAt is number {
  return linkExpiresAt !== null && linkExpiresAt <= now
}

export function getLinkEnd(linkExpiresAt: number | null, now: number = Date.now()): LinkEnd | null {
  if (linkExpiresAt === null) return null
  return hasLinkExpired(linkExpiresAt, now) ? 'expired' : 'gone'
}

export function getLinkEndCopy(t: Translate, end: LinkEnd): LinkEndCopy {
  return {
    title: t(end === 'expired' ? 'receive:link.expiredTitle' : 'receive:link.goneTitle'),
    description: t('receive:link.askAgain')
  }
}
