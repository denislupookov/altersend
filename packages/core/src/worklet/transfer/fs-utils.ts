import fs from 'bare-fs'

export function fileExists(filePath: string): Promise<boolean> {
  return new Promise((resolve) => {
    ;(fs as unknown as { stat(p: string, cb: (e: unknown) => void): void }).stat(filePath, (err) =>
      resolve(!err)
    )
  })
}

export function fileSize(filePath: string): Promise<number | null> {
  return new Promise((resolve) => {
    ;(
      fs as unknown as {
        stat(p: string, cb: (e: unknown, s?: { size: number; isFile(): boolean }) => void): void
      }
    ).stat(filePath, (err, stats) => resolve(!err && stats?.isFile() ? stats.size : null))
  })
}
