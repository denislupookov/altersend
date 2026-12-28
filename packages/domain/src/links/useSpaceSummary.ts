import { useMemo } from 'react'
import { formatDuration } from '../format'
import type { Translate } from '../i18n'
import { retryLinkAccount } from './linkCommands'
import { formatLinkDay } from './linkDates'
import { buildLinkRows, isRowOnline } from './linkRows'
import { formatFreeSpace, formatSpace, getLinkSpace, type LinkSpace } from './linkSpace'
import { getAccountLoad, type AccountLoad } from './linkState'
import { useLinksStore } from './linksStore'
import { useAccountRefresh } from './useAccountRefresh'

export interface SpaceSummary {
  space: LinkSpace | null
  load: AccountLoad
  reload: () => Promise<void>
  used: string
  whole: string
  free: string
  note: string | null
  onlineCount: string
  pausedCount: number
  lastDay: string | null
}

const NOT_KNOWN = '–'

export function useSpaceSummary(t: Translate, language: string): SpaceSummary {
  const state = useLinksStore()
  const { account, isAccountStale } = state
  const rows = useMemo(() => buildLinkRows(state), [state])

  useAccountRefresh()

  const space = account ? getLinkSpace(account) : null
  const online = rows.filter(isRowOnline).sort((a, b) => a.endsAt - b.endsAt)
  const first = online.at(0)
  const last = online.at(-1)
  const whole = formatSpace(space?.limit ?? 0)
  const load = getAccountLoad(state)

  const note = (): string | null => {
    if (load === 'failed') return t('send:links.unreachableTitle')
    if (!space || !account) return null
    if (isAccountStale) {
      const seconds = (Date.now() - account.syncedAt) / 1000
      return t('settings:space.updated', { duration: formatDuration(seconds, t) })
    }
    if (space.isOver) return t('settings:space.over', { limit: whole })
    if (!space.isAlmostFull || !first) return null
    const next = { size: formatSpace(first.size), date: formatLinkDay(first.endsAt, language) }
    return space.isFull ? t('settings:space.nextOrDelete', next) : t('settings:space.next', next)
  }

  return {
    space,
    load,
    reload: retryLinkAccount,
    used: space ? formatSpace(space.used) : NOT_KNOWN,
    whole: space ? t('settings:space.of', { size: whole }) : '',
    free: space?.isFull
      ? t('send:keepOnline.spaceNone')
      : t('send:keepOnline.spaceFree', { size: formatFreeSpace(space?.left ?? 0) }),
    note: note(),
    onlineCount: account || online.length > 0 ? String(online.length) : '',
    pausedCount: rows.filter(({ upload }) => upload?.phase === 'paused').length,
    lastDay: last ? formatLinkDay(last.endsAt, language) : null
  }
}
