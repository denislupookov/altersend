import { Directory, File, Paths } from 'expo-file-system'
import type { LinksStorage } from '@altersend/domain'

const DIRNAME = 'altersend'
const FILENAME = 'online-links.json'

function linksDirectory(): Directory | null {
  const documentDirectory = Paths.document
  if (!documentDirectory?.uri) return null
  return new Directory(documentDirectory, DIRNAME)
}

export const linksStorage: LinksStorage = {
  read: () => {
    try {
      const dir = linksDirectory()
      if (!dir) return null
      const file = new File(dir, FILENAME)
      return file.exists ? file.textSync() : null
    } catch (error) {
      console.warn('linksStorage: read failed', error)
      return null
    }
  },
  write: (value) => {
    try {
      const dir = linksDirectory()
      if (!dir) return
      if (!dir.exists) dir.create({ idempotent: true, intermediates: true })
      new File(dir, FILENAME).write(value)
    } catch (error) {
      console.warn('linksStorage: write failed', error)
    }
  }
}
