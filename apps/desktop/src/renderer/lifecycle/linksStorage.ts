import type { LinksStorage } from '@altersend/domain'

const KEY = 'altersend.links.online'

export const linksStorage: LinksStorage = {
  read: () => {
    try {
      return window.localStorage.getItem(KEY)
    } catch (error) {
      console.warn('linksStorage: read failed', error)
      return null
    }
  },
  write: (value) => {
    try {
      window.localStorage.setItem(KEY, value)
    } catch (error) {
      console.warn('linksStorage: write failed', error)
    }
  }
}
