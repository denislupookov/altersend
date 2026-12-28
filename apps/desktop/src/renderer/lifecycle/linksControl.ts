type Listener = (topic: string | null) => void

const listeners = new Set<Listener>()

export function openLinks(topic: string | null = null): void {
  for (const listener of listeners) listener(topic)
}

export function subscribeOpenLinks(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
