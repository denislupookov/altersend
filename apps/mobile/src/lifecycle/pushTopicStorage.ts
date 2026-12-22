import { Directory, File, Paths } from 'expo-file-system'

const DIRNAME = 'altersend'
const FILENAME = 'push-topics.json'

function topicsFile(): File | null {
  const documentDirectory = Paths.document
  if (!documentDirectory?.uri) return null
  return new File(new Directory(documentDirectory, DIRNAME), FILENAME)
}

function isTopicList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((topic) => typeof topic === 'string')
}

export function readSubscribedTopics(): string[] {
  try {
    const file = topicsFile()
    if (!file?.exists) return []
    const parsed: unknown = JSON.parse(file.textSync())
    return isTopicList(parsed) ? parsed : []
  } catch (err) {
    console.warn('readSubscribedTopics failed', err)
    return []
  }
}

export function writeSubscribedTopics(topics: string[]): void {
  try {
    const documentDirectory = Paths.document
    if (!documentDirectory?.uri) return
    const dir = new Directory(documentDirectory, DIRNAME)
    if (!dir.exists) dir.create({ idempotent: true, intermediates: true })
    new File(dir, FILENAME).write(JSON.stringify(topics))
  } catch (err) {
    console.warn('writeSubscribedTopics failed', err)
  }
}
