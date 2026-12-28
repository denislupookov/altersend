import { useLinksStore } from './linksStore'
import type { SavedLink } from './savedLink'

export function onLinkOnline(listener: (link: SavedLink) => void): () => void {
  return useLinksStore.subscribe(({ links }, before) => {
    if (links === before.links) return
    const known = new Set(before.links.map(({ topic }) => topic))
    for (const link of links) {
      if (!known.has(link.topic) && before.uploads[link.topic]) listener(link)
    }
  })
}
