export class SourceChangedError extends Error {
  constructor(fileName: string) {
    super(`${fileName} is no longer the file that was shared`)
    this.name = 'SourceChangedError'
  }
}
