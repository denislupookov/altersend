import { formatFileSize } from '../format'
import type { Translate } from '../i18n'
import type { KeepOnlinePhase } from './linkState'

export function uploadProgressText(t: Translate, size: number, percent: number): string {
  return t('send:keepOnline.progress', {
    done: formatFileSize((size * percent) / 100),
    total: formatFileSize(size)
  })
}

export function uploadNote(t: Translate, phase: KeepOnlinePhase, mustStayOpen: boolean): string {
  if (phase === 'paused') return t('send:keepOnline.notePaused')
  if (phase === 'waiting') return t('send:keepOnline.noteWaiting')
  return mustStayOpen ? t('send:keepOnline.noteStay') : t('send:keepOnline.noteBackground')
}
