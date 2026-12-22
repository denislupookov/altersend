import type { PushRouteInfo } from '@altersend/core'
import { isPushDirectory, type PushDirectory } from '@altersend/domain'
import { translate } from '@altersend/locales'
import { Directory, File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'

const APP_GROUP = 'group.com.altersend.mobile'
const DIRNAME = 'altersend'
const FILENAME = 'push-directory.json'
const MAX_LABELED_COUNT = 100

function countLabels(key: string): string[] {
  return Array.from({ length: MAX_LABELED_COUNT + 1 }, (_, count) => translate(key, { count }))
}

function buildDirectory(routes: PushRouteInfo[]): PushDirectory {
  return {
    version: 1,
    strings: {
      channel: translate('common:pushInvite.channel'),
      body: translate('common:pushInvite.body', { items: '{items}', size: '{size}' }),
      bodyNoSize: translate('common:pushInvite.bodyNoSize', { items: '{items}' }),
      bodyUnknown: translate('common:pushInvite.bodyUnknown')
    },
    labels: {
      files: countLabels('common:files.count'),
      texts: countLabels('common:files.texts'),
      items: countLabels('common:files.items')
    },
    devices: Object.fromEntries(
      routes.map((route) => [route.topic, { name: route.deviceName, key: route.key }])
    )
  }
}

function directoryFile(): File | null {
  if (Platform.OS === 'ios') {
    const container = Paths.appleSharedContainers?.[APP_GROUP]
    return container ? new File(container, FILENAME) : null
  }
  const documents = Paths.document
  if (!documents?.uri) return null
  return new File(new Directory(documents, DIRNAME), FILENAME)
}

export function writePushDirectory(routes: PushRouteInfo[]): void {
  try {
    const file = directoryFile()
    if (!file) return
    if (!file.parentDirectory.exists) file.parentDirectory.create({ intermediates: true })
    file.write(JSON.stringify(buildDirectory(routes)))
  } catch (err) {
    console.warn('writePushDirectory failed', err)
  }
}

export function readPushDirectory(): PushDirectory | null {
  try {
    const file = directoryFile()
    if (!file?.exists) return null
    const parsed: unknown = JSON.parse(file.textSync())
    return isPushDirectory(parsed) ? parsed : null
  } catch (err) {
    console.warn('readPushDirectory failed', err)
    return null
  }
}
