import { getLinkEnd, type LinkEnd } from '@altersend/domain'
import { connectErrorCode } from './relay'

export function linkEndFor(cause: unknown, linkExpiresAt: number | null): LinkEnd | null {
  const end = getLinkEnd(linkExpiresAt)
  const errorCode = connectErrorCode(cause)
  if (errorCode === 'relayUnreachable') return null
  if (end === 'gone' && errorCode === 'nothingShared') return null
  return end
}
