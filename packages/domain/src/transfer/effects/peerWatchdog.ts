import { getLinkEnd, hasLinkExpired } from '../../receive/linkEnd'
import { getTransferApi, reportError } from '../binding'
import { dispatchToTransferStore, transferStore } from '../store'
import { getAppActive, subscribeAppActive } from './appActive'
import { isBackgroundTransferActive } from './backgroundTransfer'
import type { TransferSessionState } from '../types'

const RECONNECT_TIMEOUT_MS = 30_000
const INITIAL_CONNECT_TIMEOUT_MS = 60_000
const ONLINE_LINK_TIMEOUT_MS = 30_000
const EXPIRED_LINK_TIMEOUT_MS = 10_000

interface WatchdogKey {
  shouldWatch: boolean
  timeoutMs: number
}

function connectTimeout(state: TransferSessionState): number {
  const hasOffers = state.incomingFileOffers.length > 0
  if (hasOffers && !state.isReconnecting) return RECONNECT_TIMEOUT_MS
  if (hasOffers || state.linkExpiresAt === null) return INITIAL_CONNECT_TIMEOUT_MS
  return hasLinkExpired(state.linkExpiresAt) ? EXPIRED_LINK_TIMEOUT_MS : ONLINE_LINK_TIMEOUT_MS
}

function evaluate(): WatchdogKey {
  const state = transferStore.getState()
  const hasOffers = state.incomingFileOffers.length > 0
  const settled = hasOffers && (state.sessionEndedByPeer || state.reconnectExhausted)
  const running = getAppActive() || isBackgroundTransferActive()
  const shouldWatch = running && state.role === 'receiver' && state.peerCount === 0 && !settled
  return { shouldWatch, timeoutMs: connectTimeout(state) }
}

let timer: ReturnType<typeof setTimeout> | null = null
let lastKey: WatchdogKey = {
  shouldWatch: false,
  timeoutMs: INITIAL_CONNECT_TIMEOUT_MS
}

async function isOffline(): Promise<boolean> {
  try {
    const { status } = await getTransferApi().worker.checkNetwork()
    return status === 'offline'
  } catch (err) {
    reportError('peerWatchdog.checkNetwork', err)
    return false
  }
}

async function giveUp(): Promise<void> {
  const attempt = timer
  const { incomingFileOffers, linkExpiresAt } = transferStore.getState()
  const keepSessionState = incomingFileOffers.length > 0
  const looksGone = !keepSessionState && getLinkEnd(linkExpiresAt) === 'gone'

  const offline = looksGone && (await isOffline())
  if (timer !== attempt) return
  dispatchToTransferStore({ type: 'peer_unreachable', isOffline: offline })

  const { worker } = getTransferApi()
  await (keepSessionState ? worker.closePeers() : worker.disconnect())
}

function applyKey(key: WatchdogKey): void {
  if (key.shouldWatch === lastKey.shouldWatch && key.timeoutMs === lastKey.timeoutMs) {
    return
  }
  lastKey = key
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (!key.shouldWatch) return
  timer = setTimeout(() => {
    giveUp().catch((err: unknown) => {
      reportError('peerWatchdog.teardown', err)
    })
  }, key.timeoutMs)
}

let started = false
let unsubscribers: Array<() => void> = []

export function startPeerWatchdog(): () => void {
  if (started) return teardown
  started = true
  applyKey(evaluate())

  const reevaluate = () => applyKey(evaluate())
  unsubscribers = [transferStore.subscribe(reevaluate), subscribeAppActive(reevaluate)]

  return teardown
}

function teardown(): void {
  if (!started) return
  started = false
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  lastKey = { shouldWatch: false, timeoutMs: INITIAL_CONNECT_TIMEOUT_MS }
  unsubscribers.forEach((off) => off())
  unsubscribers = []
}
