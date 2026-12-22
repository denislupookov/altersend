import { getApps } from '@react-native-firebase/app'
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  subscribeToTopic,
  unsubscribeFromTopic,
  type Messaging,
  type RemoteMessage
} from '@react-native-firebase/messaging'
import { Platform } from 'react-native'
import {
  getPushRoutes,
  openPushInvite,
  subscribeAppActive,
  transferStore,
  whenTransferReady
} from '@altersend/domain'
import { captureIn } from '../sentry'
import { requestNotificationPermission } from './notificationPermission'
import { writePushDirectory } from './pushDirectory'
import { readSubscribedTopics, writeSubscribedTopics } from './pushTopicStorage'

const report = (context: string) => captureIn(`pushNotifications.${context}`)

let syncing: Promise<void> = Promise.resolve()

function payloadOf(message: RemoteMessage | null): string | null {
  const payload = message?.data?.payload
  return typeof payload === 'string' ? payload : null
}

function openFromMessage(message: RemoteMessage | null): void {
  const payload = payloadOf(message)
  if (payload) openPushInvite(payload)
}

async function askPermission(messaging: Messaging): Promise<void> {
  if (Platform.OS === 'ios') {
    await requestPermission(messaging)
    return
  }
  await requestNotificationPermission()
}

async function syncTopics(messaging: Messaging): Promise<void> {
  const routes = await getPushRoutes()
  if (!routes) return
  writePushDirectory(routes)
  const topics = routes.map((route) => route.topic)
  if (topics.length > 0) await askPermission(messaging)
  const recorded = readSubscribedTopics()
  writeSubscribedTopics([...new Set([...recorded, ...topics])])
  await Promise.all(topics.map((topic) => subscribeToTopic(messaging, topic)))
  const removed = recorded.filter((topic) => !topics.includes(topic))
  await Promise.all(removed.map((topic) => unsubscribeFromTopic(messaging, topic)))
  writeSubscribedTopics(topics)
}

function scheduleSync(messaging: Messaging): void {
  syncing = syncing.then(() => syncTopics(messaging)).catch(report('sync'))
}

export function startPushNotifications(): void {
  if (getApps().length === 0) return
  const messaging = getMessaging()

  onMessage(messaging, openFromMessage)
  onNotificationOpenedApp(messaging, openFromMessage)
  getInitialNotification(messaging).then(openFromMessage).catch(report('initial'))
  onTokenRefresh(messaging, () => scheduleSync(messaging))

  transferStore.subscribe((state, previous) => {
    if (state.peers !== previous.peers) scheduleSync(messaging)
  })
  subscribeAppActive((active) => {
    if (active) scheduleSync(messaging)
  })
  whenTransferReady()
    .then(() => scheduleSync(messaging))
    .catch(report('ready'))
}
