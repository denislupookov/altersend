import { useEffect, useRef } from 'react'
import {
  formatLinkDay,
  linkLabel,
  onLinkOnline,
  useTransferStore,
  type SavedLink
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { bridgeApi } from '../api/bridgeApi'
import { useToast } from '../components'
import { captureException } from '../sentry'
import { openLinks } from './linksControl'

const TOAST_MS = 6000

export function LinkOnlineNotice({ isShareOpen }: { isShareOpen: boolean }) {
  const { t, i18n } = useTranslation(['send', 'common'])
  const toast = useToast()
  const sharedTopic = useTransferStore((state) => state.topic)

  const announce = (link: SavedLink) => {
    const date = formatLinkDay(link.expiresAt, i18n.resolvedLanguage ?? i18n.language)
    const title = t('send:keepOnline.onlineToast', { date })
    const label = linkLabel(link, t)
    const isOnScreen = isShareOpen && link.topic === sharedTopic

    if (document.hidden) {
      const notification = new Notification(title, { body: label })
      notification.onclick = () => {
        bridgeApi
          .revealWindow()
          .then(() => openLinks(link.topic))
          .catch((error: unknown) => captureException(error, 'revealWindow'))
      }
      return
    }
    toast.show({
      title,
      hint: isOnScreen ? t('send:keepOnline.onHint') : label,
      durationMs: TOAST_MS,
      onClick: isOnScreen ? undefined : () => openLinks(link.topic)
    })
  }

  const announceRef = useRef(announce)
  announceRef.current = announce

  useEffect(() => onLinkOnline((link) => announceRef.current(link)), [])

  return null
}
