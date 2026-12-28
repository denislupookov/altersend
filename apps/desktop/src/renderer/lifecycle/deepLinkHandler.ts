import { canJoinFromDeepLink, joinSession, parseJoinLink } from '@altersend/domain'
import { bridgeApi, hasBridge } from '../api/bridgeApi'

let started = false
let unsubscribe: (() => void) | null = null

export function startDeepLinkHandler(): () => void {
  if (started) return teardown
  if (!hasBridge()) return teardown
  started = true

  unsubscribe = bridgeApi.onDeepLink((url: string) => {
    if (!url.startsWith('altersend://')) return
    const link = parseJoinLink(url)
    if (!link) return
    if (!canJoinFromDeepLink(link.topic)) {
      console.warn('deepLinkHandler: ignoring incoming URL — session already active')
      return
    }
    joinSession(link.topic, link.expiresAt).catch((err) => {
      console.warn('deepLinkHandler: joinSession failed', err)
    })
  })

  return teardown
}

function teardown(): void {
  if (!started) return
  started = false
  if (unsubscribe) {
    unsubscribe()
    unsubscribe = null
  }
}
