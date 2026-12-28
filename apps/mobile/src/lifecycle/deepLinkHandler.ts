import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import {
  canJoinFromDeepLink,
  extractJoinCode,
  isPairUrl,
  joinSession,
  openPushInvite,
  parseJoinLink,
  webAppUrl
} from '@altersend/domain'
import { onLinkNotificationOpened, takeOpenedLinkNotification } from '@/modules/transfer-service'
import { parseLinkUrl, type LinkUrl } from './linkUrl'
import { followLinkUrl } from './openLinks'
import { pushInvitePayload } from './pushInviteLink'

let started = false
let subscription: { remove(): void } | null = null
let routerReady = false
let pendingPairCode: string | null = null
let pendingLink: LinkUrl | null = null
let unsubscribeNotifications: (() => void) | null = null

export function startDeepLinkHandler(): () => void {
  if (started) return teardown
  started = true

  Linking.getInitialURL()
    .then((url) => {
      if (url) handleUrl(url)
    })
    .catch(() => {})

  subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url))
  unsubscribeNotifications = onLinkNotificationOpened(openTappedNotification)
  openTappedNotification()

  return teardown
}

export function markRouterReady(): void {
  if (routerReady) return
  routerReady = true

  const code = pendingPairCode
  pendingPairCode = null
  if (code) openPairing(code)

  const link = pendingLink
  pendingLink = null
  if (link) openLink(link)
}

const ALLOWED_SCHEMES = ['altersend://', 'com.altersend.mobile://']
const RECEIVE_LINK_PREFIX = `${webAppUrl}/r`

function isAllowedUrl(url: string): boolean {
  return ALLOWED_SCHEMES.some((s) => url.startsWith(s)) || url.startsWith(RECEIVE_LINK_PREFIX)
}

function handleUrl(url: string): void {
  if (!isAllowedUrl(url)) return
  const link = parseLinkUrl(url)
  if (link) {
    openLink(link)
    return
  }
  const pushPayload = pushInvitePayload(url)
  if (pushPayload) {
    openPushInvite(pushPayload)
    return
  }
  if (isPairUrl(url)) {
    const code = extractJoinCode(url)
    if (code) openPairing(code)
    return
  }

  const joinLink = parseJoinLink(url)
  if (!joinLink) return

  if (!canJoinFromDeepLink(joinLink.topic)) {
    console.warn('deepLinkHandler: ignoring incoming URL — session already active')
    return
  }

  joinSession(joinLink.topic, joinLink.expiresAt).catch((err) => {
    console.warn('deepLinkHandler: joinSession failed', err)
  })
}

function openTappedNotification(): void {
  const url = takeOpenedLinkNotification()
  if (url) handleUrl(url)
}

function openLink(link: LinkUrl): void {
  if (!routerReady) {
    pendingLink = link
    return
  }
  followLinkUrl(link)
}

function openPairing(code: string): void {
  if (!routerReady) {
    pendingPairCode = code
    return
  }

  try {
    router.navigate({ pathname: '/devices', params: { pairCode: code } })
  } catch (err) {
    console.warn('deepLinkHandler: pair navigate failed', err)
  }
}

function teardown(): void {
  if (!started) return
  started = false
  routerReady = false
  pendingPairCode = null
  pendingLink = null
  unsubscribeNotifications?.()
  unsubscribeNotifications = null
  if (subscription) {
    subscription.remove()
    subscription = null
  }
}
