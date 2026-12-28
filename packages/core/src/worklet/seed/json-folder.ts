import fs from 'bare-fs'

const EXTENSION = '.json'

function isMissing(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT'
}

export class JsonFolder {
  private writes: Promise<unknown> = Promise.resolve()

  constructor(private readonly root: string) {}

  async readAll(): Promise<unknown[]> {
    const names = await this.names()
    const values = await Promise.all(
      names.filter((name) => name.endsWith(EXTENSION)).map((name) => this.read(name))
    )
    return values.filter((value) => value !== null)
  }

  write(name: string, value: unknown): Promise<void> {
    const body = JSON.stringify(value)
    return this.enqueue(async () => {
      const path = this.pathOf(name)
      await fs.promises.mkdir(this.root, { recursive: true })
      await fs.promises.writeFile(`${path}.tmp`, body, 'utf8')
      await fs.promises.rename(`${path}.tmp`, path)
    })
  }

  remove(name: string): Promise<void> {
    return this.enqueue(async () => {
      try {
        await fs.promises.unlink(this.pathOf(name))
      } catch (err) {
        if (!isMissing(err)) throw err
      }
    })
  }

  private pathOf(name: string): string {
    return `${this.root}/${name}${EXTENSION}`
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const next = this.writes.then(task, task)
    this.writes = next.catch((err: unknown) => console.warn('[seed] could not save', err))
    return next
  }

  private async names(): Promise<string[]> {
    try {
      return await fs.promises.readdir(this.root)
    } catch (err) {
      if (!isMissing(err)) console.warn('[seed] could not list saved uploads', err)
      return []
    }
  }

  private async read(name: string): Promise<unknown> {
    try {
      return JSON.parse(await fs.promises.readFile(`${this.root}/${name}`, 'utf8'))
    } catch (err) {
      console.warn(`[seed] could not read ${name}`, err)
      return null
    }
  }
}
