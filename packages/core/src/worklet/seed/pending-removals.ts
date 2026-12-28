import type { JsonFolder } from './json-folder'
import type { SeedRemovalType } from './protocol'

const FILE_NAME = 'pending'

export interface PendingRemoval {
  type: SeedRemovalType
  discoveryKey: string
}

function isPendingRemoval(value: unknown): value is PendingRemoval {
  if (!value || typeof value !== 'object') return false
  const { type, discoveryKey } = value as Record<string, unknown>
  return (type === 'seed-delete' || type === 'seed-discard') && typeof discoveryKey === 'string'
}

export class PendingRemovals {
  private removals: PendingRemoval[] = []

  constructor(private readonly folder: JsonFolder) {}

  async load(): Promise<void> {
    const saved = (await this.folder.readAll()).flat().filter(isPendingRemoval)
    this.removals = [...saved, ...this.removals]
  }

  all(): PendingRemoval[] {
    return [...this.removals]
  }

  has(discoveryKey: string): boolean {
    return this.removals.some((removal) => removal.discoveryKey === discoveryKey)
  }

  add(removal: PendingRemoval): Promise<void> {
    return this.save([...this.without(removal.discoveryKey), removal])
  }

  forget(discoveryKey: string): Promise<void> {
    if (!this.has(discoveryKey)) return Promise.resolve()
    return this.save(this.without(discoveryKey))
  }

  private without(discoveryKey: string): PendingRemoval[] {
    return this.removals.filter((removal) => removal.discoveryKey !== discoveryKey)
  }

  private save(removals: PendingRemoval[]): Promise<void> {
    this.removals = removals
    return removals.length === 0
      ? this.folder.remove(FILE_NAME)
      : this.folder.write(FILE_NAME, removals)
  }
}
