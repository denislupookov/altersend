import type { SeedRejectCode } from './protocol'

export class SeedRejectedError extends Error {
  constructor(
    readonly code: SeedRejectCode,
    reason: string
  ) {
    super(reason)
    this.name = 'SeedRejectedError'
  }
}
