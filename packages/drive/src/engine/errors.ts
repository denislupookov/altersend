export class IntegrityError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IntegrityError'
  }
}

export class VerifyMismatchError extends Error {
  readonly matched: number
  readonly total: number

  constructor(message: string, matched: number, total: number) {
    super(message)
    this.name = 'VerifyMismatchError'
    this.matched = matched
    this.total = total
  }
}
