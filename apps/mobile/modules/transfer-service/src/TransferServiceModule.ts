import { requireOptionalNativeModule } from 'expo-modules-core'

export const INDETERMINATE_PROGRESS = -1

export interface TransferNotificationContent {
  title: string
  text: string
  subText: string
  progress: number
}

type TransferServiceEvent = 'onStopped' | 'onRefused' | 'onLinkNotificationOpened'

interface TransferServiceNativeModule {
  start(content: TransferNotificationContent, channelName: string): Promise<void>
  update(content: TransferNotificationContent): Promise<void>
  notifyCompleted(title: string, text: string, channelName: string): Promise<void>
  setTransferring(transferring: boolean): Promise<void>
  openSealedInvite(keyHex: string, sealedBase64: string): Promise<string | null>
  showInviteNotification(
    title: string,
    body: string,
    url: string,
    channelName: string
  ): Promise<void>
  showLinkNotification(title: string, body: string, url: string, channelName: string): Promise<void>
  requestLinkNotifications(): Promise<void>
  takeOpenedLinkNotification(): string | null
  stop(): Promise<void>
  addListener(event: TransferServiceEvent, listener: () => void): { remove: () => void }
}

const nativeModule = requireOptionalNativeModule<TransferServiceNativeModule>('TransferService')

function withModule(call: (module: TransferServiceNativeModule) => Promise<void>): Promise<void> {
  return nativeModule ? call(nativeModule) : Promise.resolve()
}

export function isTransferServiceAvailable(): boolean {
  return nativeModule != null
}

export function startTransferService(
  content: TransferNotificationContent,
  channelName: string
): Promise<void> {
  return withModule((module) => module.start(content, channelName))
}

export function updateTransferService(content: TransferNotificationContent): Promise<void> {
  return withModule((module) => module.update(content))
}

export function notifyTransferCompleted(
  title: string,
  text: string,
  channelName: string
): Promise<void> {
  return withModule((module) => module.notifyCompleted(title, text, channelName))
}

export function setTransferServiceTransferring(transferring: boolean): Promise<void> {
  return withModule((module) => module.setTransferring(transferring))
}

export function openSealedInvite(keyHex: string, sealedBase64: string): Promise<string | null> {
  return nativeModule ? nativeModule.openSealedInvite(keyHex, sealedBase64) : Promise.resolve(null)
}

export function showInviteNotification(
  title: string,
  body: string,
  url: string,
  channelName: string
): Promise<void> {
  return withModule((module) => module.showInviteNotification(title, body, url, channelName))
}

export function stopTransferService(): Promise<void> {
  return withModule((module) => module.stop())
}

export function showLinkNotification(
  title: string,
  body: string,
  url: string,
  channelName: string
): Promise<void> {
  return withModule((module) => module.showLinkNotification(title, body, url, channelName))
}

export function requestLinkNotifications(): Promise<void> {
  return withModule((module) => module.requestLinkNotifications())
}

export function takeOpenedLinkNotification(): string | null {
  return nativeModule?.takeOpenedLinkNotification() ?? null
}

function listen(event: TransferServiceEvent, listener: () => void): () => void {
  if (!nativeModule) return () => {}
  const subscription = nativeModule.addListener(event, listener)
  return () => subscription.remove()
}

export function onTransferServiceStopped(listener: () => void): () => void {
  return listen('onStopped', listener)
}

export function onBackgroundRefused(listener: () => void): () => void {
  return listen('onRefused', listener)
}

export function onLinkNotificationOpened(listener: () => void): () => void {
  return listen('onLinkNotificationOpened', listener)
}
