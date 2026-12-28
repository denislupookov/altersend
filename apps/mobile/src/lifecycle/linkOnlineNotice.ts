import { AppState } from 'react-native'
import { formatLinkDay, linkLabel, onLinkOnline, transferStore } from '@altersend/domain'
import { i18nextInstance, translate } from '@altersend/locales'
import { showLinkNotification } from '@/modules/transfer-service'
import { pushToast } from '../components/Toast/toastBridge'
import { captureIn } from '../sentry'
import { getChannelName } from './backgroundTransferNotification'
import { buildLinkUrl } from './linkUrl'
import { openLinks } from './openLinks'

const TOAST_MS = 6000

export function startLinkOnlineNotice(): () => void {
  return onLinkOnline((link) => {
    const { topic, expiresAt } = link
    const date = formatLinkDay(
      expiresAt,
      i18nextInstance.resolvedLanguage ?? i18nextInstance.language
    )
    const title = translate('send:keepOnline.onlineToast', { date })
    const label = linkLabel(link, translate)
    const isOnScreen = transferStore.getState().topic === topic

    if (AppState.currentState !== 'active') {
      showLinkNotification(title, label, buildLinkUrl('open', topic), getChannelName()).catch(
        captureIn('linkOnlineNotice')
      )
      return
    }
    pushToast({
      title,
      hint: isOnScreen ? translate('send:keepOnline.onHint') : label,
      durationMs: TOAST_MS,
      onPress: isOnScreen ? undefined : () => openLinks(topic)
    })
  })
}
