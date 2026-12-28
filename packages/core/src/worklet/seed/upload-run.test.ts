import { describe, expect, it, vi } from 'vitest'
import type { HeldUpload } from './held-upload'
import type { SeedAttempt } from './seed-client'
import { SeedRejectedError } from './seed-rejected-error'
import { SourceChangedError } from './source-changed-error'
import { UploadRun } from './upload-run'
import { AbortError } from '../transfer/utils'

const SIZE = 1000
const EXPIRES_AT = 1_900_000_000_000

function heldUpload(changes: Partial<HeldUpload> = {}): HeldUpload {
  return {
    topic: 'a'.repeat(64),
    transferId: 't1',
    uploadId: 'b'.repeat(32),
    salt: 'c'.repeat(64),
    expiresInDays: 7,
    offers: [],
    files: [{ id: 'f1', path: '/f1', size: SIZE, modifiedAt: 1, isTemporary: false }],
    summary: { name: 'f1', moreCount: 0, fileCount: 1, textCount: 0, totalSize: SIZE },
    wasAccepted: false,
    sentBytes: 0,
    lastSentAt: Date.now(),
    ...changes
  }
}

type Step = (attempt: SeedAttempt) => Promise<{ expiresAt: number }>

const stored: Step = async ({ onAccepted, onProgress }) => {
  onAccepted(0)
  onProgress(SIZE)
  return { expiresAt: EXPIRES_AT }
}

const breaksAt =
  (receivedBefore: number, sent: number): Step =>
  async ({ onAccepted, onProgress }) => {
    onAccepted(receivedBefore)
    onProgress(sent)
    throw new Error('Lost the connection to the seeder')
  }

const failsAt =
  (sent: number): Step =>
  async ({ onAccepted, onProgress }) => {
    onAccepted(0)
    onProgress(sent)
    throw new SeedRejectedError('failed', 'broken')
  }

const fails =
  (err: Error): Step =>
  () =>
    Promise.reject(err)

const hangs: Step = ({ onAccepted, signal }) =>
  new Promise((_resolve, reject) => {
    onAccepted(0)
    signal.addEventListener('abort', () => reject(new AbortError()))
  })

function start(steps: Step[], upload = heldUpload()) {
  const queue = [...steps]
  const client = {
    upload: vi.fn((_u: HeldUpload, attempt: SeedAttempt) => queue.shift()!(attempt))
  }
  const onProgress = vi.fn()
  const onWaiting = vi.fn()
  const save = vi.fn(() => Promise.resolve())
  const run = new UploadRun(upload, {
    client,
    token: () => 'token',
    save,
    onProgress,
    onWaiting,
    retryDelaysMs: [1]
  })
  return { run, reply: run.run(), client, onProgress, onWaiting, save, upload }
}

describe('UploadRun', () => {
  it('stores an upload and reports its progress', async () => {
    const { reply, onProgress, onWaiting } = start([stored])
    expect(await reply).toEqual({ ok: true, expiresAt: EXPIRES_AT })
    expect(onProgress).toHaveBeenLastCalledWith(SIZE, SIZE)
    expect(onWaiting).not.toHaveBeenCalled()
  })

  it('waits and goes on when the connection breaks', async () => {
    const { reply, client, onWaiting } = start([breaksAt(0, 400), breaksAt(400, 700), stored])
    expect(await reply).toMatchObject({ ok: true })
    expect(client.upload).toHaveBeenCalledTimes(3)
    expect(onWaiting).toHaveBeenCalledTimes(2)
  })

  it('does not let the progress drop when it goes on a little further back', async () => {
    const { reply, onProgress } = start([
      breaksAt(0, 460),
      breaksAt(430, 450),
      breaksAt(440, 800),
      fails(new SeedRejectedError('invalid', 'stop here'))
    ])
    await reply
    const sent = onProgress.mock.calls.map(([bytes]) => bytes as number)
    expect(sent).toEqual([...sent].sort((a, b) => a - b))
  })

  it('starts from zero when nothing was kept for it', async () => {
    const { reply, onProgress } = start([breaksAt(0, 460), breaksAt(0, 10), stored])
    await reply
    expect(onProgress.mock.calls.map(([bytes]) => bytes as number)).toEqual([
      0,
      460,
      0,
      10,
      0,
      SIZE
    ])
  })

  it('gives up straight away when the first connection fails', async () => {
    const { reply, client } = start([fails(new Error('Could not reach the seeder'))])
    expect(await reply).toEqual({ ok: false, reason: 'failed' })
    expect(client.upload).toHaveBeenCalledTimes(1)
  })

  it('gives up when the kept part has run out', async () => {
    const yesterday = Date.now() - 25 * 60 * 60 * 1000
    const { reply } = start(
      [fails(new Error('Could not reach the seeder'))],
      heldUpload({ wasAccepted: true, sentBytes: 460, lastSentAt: yesterday })
    )
    expect(await reply).toEqual({ ok: false, reason: 'failed' })
  })

  it('stops for a file that changed and for a refused account', async () => {
    const accepted = () => heldUpload({ wasAccepted: true })
    const changed = start([fails(new SourceChangedError('f1'))], accepted())
    expect(await changed.reply).toEqual({ ok: false, reason: 'failed' })
    const refused = start([fails(new SeedRejectedError('over-quota', 'full'))], accepted())
    expect(await refused.reply).toEqual({ ok: false, reason: 'over-quota' })
    const ended = start([fails(new SeedRejectedError('not-pro', 'ended'))], accepted())
    expect(await ended.reply).toEqual({ ok: false, reason: 'not-pro' })
  })

  it('pauses when the server keeps failing', async () => {
    const failure = fails(new SeedRejectedError('failed', 'broken'))
    const { reply, client } = start(
      [failure, failure, failure, failure],
      heldUpload({ wasAccepted: true })
    )
    expect(await reply).toEqual({ ok: false, reason: 'paused' })
    expect(client.upload).toHaveBeenCalledTimes(4)
  })

  it('pauses when the server fails at the same place again and again', async () => {
    const { reply, client } = start([failsAt(400), failsAt(400), failsAt(400), failsAt(400)])
    expect(await reply).toEqual({ ok: false, reason: 'paused' })
    expect(client.upload).toHaveBeenCalledTimes(4)
  })

  it('stops at once when paused or cancelled', async () => {
    for (const reason of ['paused', 'cancelled'] as const) {
      const { run, reply } = start([hangs])
      await vi.waitFor(() => expect(run.upload.wasAccepted).toBe(true))
      run.stop(reason)
      expect(await reply).toEqual({ ok: false, reason })
    }
  })

  it('stops while it waits for the connection', async () => {
    const { run, reply, onWaiting } = start([breaksAt(0, 400), hangs])
    await vi.waitFor(() => expect(onWaiting).toHaveBeenCalled())
    run.stop('paused')
    expect(await reply).toEqual({ ok: false, reason: 'paused' })
  })

  it('goes on by itself after the app was asleep, without a waiting message', async () => {
    const { run, reply, client, onWaiting } = start([hangs, stored])
    await vi.waitFor(() => expect(run.upload.wasAccepted).toBe(true))
    run.suspend()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(client.upload).toHaveBeenCalledTimes(1)
    run.wake()
    expect(await reply).toMatchObject({ ok: true })
    expect(onWaiting).not.toHaveBeenCalled()
  })
})
