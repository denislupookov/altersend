import { useMemo } from 'react'
import { formatDuration, formatFileSize } from '../format'
import type { Translate } from '../i18n'
import { deleteLink, resumeLinkUpload, retryLinkAccount } from './linkCommands'
import { formatLinkDay } from './linkDates'
import { buildLinkRows, type LinkRow } from './linkRows'
import { formatSpace } from './linkSpace'
import { getAccountLoad, type AccountLoad } from './linkState'
import { useLinksStore } from './linksStore'
import { linkLabel } from './savedLink'
import { useAccountRefresh } from './useAccountRefresh'

export interface LinkItem extends LinkRow {
  label: string
  detail: string
}

export interface LinksViewModel {
  items: LinkItem[]
  load: AccountLoad
  reload: () => Promise<void>
  remove: (item: LinkItem) => Promise<boolean>
  resume: (item: LinkItem) => Promise<void>
}

const HOUR = 3600

function holdSeconds(endsAt: number): number {
  const seconds = (endsAt - Date.now()) / 1000
  return seconds > HOUR ? Math.ceil(seconds / HOUR) * HOUR : seconds
}

function rowDetail(row: LinkRow, t: Translate, language: string): string {
  if (row.isDeleting) return t('send:keepOnline.deleting')
  if (row.isElsewhere && row.upload) {
    return row.upload.phase === 'paused'
      ? t('send:links.pausedElsewhereDetail', {
          size: formatSpace(row.size),
          duration: formatDuration(holdSeconds(row.endsAt), t)
        })
      : formatSpace(row.size)
  }
  if (row.upload) {
    const { phase, percent } = row.upload
    return t(`send:keepOnline.${phase}`, { percent })
  }
  const date = formatLinkDay(row.endsAt, language)
  if (row.size === 0) return t('send:links.untilDate', { date })
  return t('send:links.details', { size: formatFileSize(row.size), date })
}

function rowLabel(row: LinkRow, t: Translate): string {
  if (row.summary) return linkLabel(row.summary, t)
  if (!row.upload) return t('send:links.otherDevice')
  return row.upload.phase === 'paused'
    ? t('send:links.pausedElsewhere')
    : t('send:links.uploadingElsewhere')
}

export function useLinks(t: Translate, language: string): LinksViewModel {
  const state = useLinksStore()
  const rows = useMemo(() => buildLinkRows(state), [state])

  useAccountRefresh()

  return {
    load: getAccountLoad(state),
    reload: retryLinkAccount,
    items: rows.map((row) => ({
      ...row,
      label: rowLabel(row, t),
      detail: rowDetail(row, t, language)
    })),
    remove: ({ topic, id }) => deleteLink(topic === null ? { discoveryKey: id } : { topic }),
    resume: ({ id }) => resumeLinkUpload(id)
  }
}
