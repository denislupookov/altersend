import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { access, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { configureSeeder, setAccountToken } from './config'
import type { HeldUpload } from './held-upload'
import { SEED_HOLD_MS, type SeedShares } from './protocol'
import {
  discoveryHex,
  type SeedAttempt,
  type SeedClient,
  type SeedRemovalInput
} from './seed-client'
import { SeedRejectedError } from './seed-rejected-error'
import { SourceChangedError } from './source-changed-error'
import { SeedUploads, type SeedUploadsOptions } from './seed-uploads'
import { AbortError } from '../transfer/utils'

const TOPIC = 'a'.repeat(64)
const EXPIRES_AT = 1_900_000_000_000
const SUMMARY = { name: 'film.mp4', moreCount: 0, fileCount: 1, textCount: 0, totalSize: 5 }
const NO_SHARES: SeedShares = { type: 'seed-shares', shares: [], uploads: [], used: 0, limit: 100 }

let root = ''
let filePath = ''

const sending = (_upload: HeldUpload, { onAccepted, onProgress, signal }: SeedAttempt) =>
  new Promise<{ expiresAt: number }>((_resolve, reject) => {
    onAccepted(0)
    onProgress(2)
    signal.addEventListener('abort', () => reject(new AbortError()))
  })

const storing = (_upload: HeldUpload, { onAccepted }: SeedAttempt) => {
  onAccepted(0)
  return Promise.resolve({ expiresAt: EXPIRES_AT })
}

function fakeClient() {
  return {
    upload: vi.fn(storing) as ReturnType<typeof vi.fn<SeedClient['upload']>>,
    remove: vi.fn((_input: SeedRemovalInput) => Promise.resolve()),
    list: vi.fn(() => Promise.resolve(NO_SHARES))
  }
}

function createUploads(client = fakeClient(), options: Partial<SeedUploadsOptions> = {}) {
  const uploads = new SeedUploads({
    root: join(root, 'uploads'),
    client: client as unknown as SeedClient,
    uploadToken: () => 'token',
    isShared: () => false,
    onProgress: vi.fn(),
    onWaiting: vi.fn(),
    retryDelaysMs: [1],
    ...options
  })
  return { uploads, client }
}

const share = (topic = TOPIC, isTemporary = false) => ({
  topic,
  transferId: 't1',
  offers: [
    {
      id: 'f1',
      transferId: 't1',
      kind: 'file' as const,
      name: 'film.mp4',
      path: '/film.mp4',
      size: 5
    }
  ],
  fileFor: () => ({ path: filePath, isTemporary }),
  expiresInDays: 7 as const,
  summary: SUMMARY
})

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false
  )

async function pausedUpload(client = fakeClient(), isTemporary = false) {
  client.upload.mockImplementationOnce(sending)
  const { uploads } = createUploads(client)
  const reply = uploads.start(share(TOPIC, isTemporary))
  await vi.waitFor(async () => expect((await uploads.heldSeeds())[0]?.bytesTransferred).toBe(2))
  uploads.pause(TOPIC)
  expect(await reply).toEqual({ ok: false, reason: 'paused' })
  return { uploads, client }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'altersend-uploads-'))
  filePath = join(root, 'film.mp4')
  await writeFile(filePath, 'hello')
  configureSeeder('d'.repeat(64))
  setAccountToken('last-token')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('SeedUploads', () => {
  it('forgets an upload once it is online', async () => {
    const { uploads } = createUploads()
    expect(await uploads.start(share())).toEqual({ ok: true, expiresAt: EXPIRES_AT })
    expect(await uploads.heldSeeds()).toEqual([])
    expect(await readdir(join(root, 'uploads/held'))).toEqual([])
  })

  it('goes on with the same upload after the app was closed', async () => {
    const { client } = await pausedUpload()
    const first = client.upload.mock.calls[0][0]

    const reopened = createUploads()
    expect(await reopened.uploads.heldSeeds()).toMatchObject([
      { topic: TOPIC, bytesTransferred: 2, totalBytes: 5, summary: SUMMARY, active: false }
    ])
    expect(await reopened.uploads.resume(TOPIC)).toMatchObject({ ok: true })
    expect(reopened.client.upload.mock.calls[0][0]).toMatchObject({
      uploadId: first.uploadId,
      salt: first.salt
    })
    expect(await reopened.uploads.heldSeeds()).toEqual([])
  })

  it('does not put the share code in a file name', async () => {
    await pausedUpload()
    expect(await readdir(join(root, 'uploads', 'held'))).toEqual([`${discoveryHex(TOPIC)}.json`])
  })

  it('drops an upload that nobody finished in time', async () => {
    await pausedUpload(fakeClient(), true)
    vi.useFakeTimers({ now: Date.now() + SEED_HOLD_MS + 1000, toFake: ['Date'] })
    try {
      const { uploads } = createUploads()
      expect(await uploads.heldSeeds()).toEqual([])
      expect(await exists(filePath)).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('frees the space at the server when an upload cannot go on', async () => {
    const { client, uploads } = await pausedUpload()
    client.upload.mockRejectedValueOnce(new SourceChangedError('film.mp4'))
    expect(await uploads.resume(TOPIC)).toEqual({ ok: false, reason: 'failed' })
    await vi.waitFor(() => expect(client.remove).toHaveBeenCalledTimes(1))
    expect(client.remove.mock.calls[0][0].type).toBe('seed-discard')
  })

  it('cannot go on with a file that is gone', async () => {
    const { uploads } = createUploads()
    await rm(filePath)
    expect(await uploads.start(share())).toEqual({ ok: false, reason: 'failed' })
    expect(await uploads.resume(TOPIC)).toEqual({ ok: false, reason: 'failed' })
  })

  it('keeps temporary copies while an upload may still need them', async () => {
    const { uploads } = await pausedUpload(fakeClient(), true)
    expect(uploads.keeps(filePath)).toBe(true)
    await uploads.cancel(TOPIC)
    expect(uploads.keeps(filePath)).toBe(false)
    expect(await exists(filePath)).toBe(false)
  })

  it('leaves a temporary copy alone while it is still being shared', async () => {
    const { uploads } = createUploads(fakeClient(), { isShared: () => true })
    await uploads.start(share(TOPIC, true))
    expect(await exists(filePath)).toBe(true)
  })

  it('tells the server to drop a cancelled upload', async () => {
    const { uploads, client } = await pausedUpload()
    await uploads.cancel(TOPIC)
    expect(client.remove.mock.calls[0][0]).toEqual({
      type: 'seed-discard',
      discoveryKey: discoveryHex(TOPIC),
      token: 'last-token'
    })
    expect(await uploads.heldSeeds()).toEqual([])
  })

  it('sends a delete made without internet when the app is opened again', async () => {
    const offline = fakeClient()
    offline.remove.mockRejectedValue(new Error('Could not reach the seeder'))
    const first = createUploads(offline)
    expect(await first.uploads.delete({ topic: TOPIC })).toEqual({ ok: true, pending: true })

    const { uploads, client } = createUploads()
    await uploads.flushRemovals()
    expect(client.remove).toHaveBeenCalledTimes(1)
    await uploads.flushRemovals()
    expect(client.remove).toHaveBeenCalledTimes(1)
  })

  it('does not delete a link that was put online again', async () => {
    const client = fakeClient()
    client.remove.mockRejectedValueOnce(new Error('Could not reach the seeder'))
    const { uploads } = createUploads(client)
    await uploads.delete({ topic: TOPIC })
    await uploads.start(share())
    await uploads.flushRemovals()
    expect(client.remove).toHaveBeenCalledTimes(1)
  })

  it('waits for a late delete before the same link goes online again', async () => {
    const client = fakeClient()
    client.remove.mockRejectedValueOnce(new Error('Could not reach the seeder'))
    const { uploads } = createUploads(client)
    await uploads.delete({ topic: TOPIC })

    const steps: string[] = []
    client.remove.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
      steps.push('deleted')
    })
    client.upload.mockImplementationOnce((upload, attempt) => {
      steps.push('uploaded')
      return storing(upload, attempt)
    })
    const flushed = uploads.flushRemovals()
    await vi.waitFor(() => expect(client.remove).toHaveBeenCalledTimes(2))
    expect(await uploads.start(share())).toMatchObject({ ok: true })
    await flushed
    expect(steps).toEqual(['deleted', 'uploaded'])
  })

  it('skips a waiting delete when the link went online while others were sent', async () => {
    const other = 'b'.repeat(64)
    const client = fakeClient()
    client.remove.mockRejectedValueOnce(new Error('Could not reach the seeder'))
    client.remove.mockRejectedValueOnce(new Error('Could not reach the seeder'))
    const { uploads } = createUploads(client)
    await uploads.delete({ topic: other })
    await uploads.delete({ topic: TOPIC })

    let finish = () => {}
    client.remove.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)))
    const flushed = uploads.flushRemovals()
    await vi.waitFor(() => expect(client.remove).toHaveBeenCalledTimes(3))
    await uploads.start(share())
    finish()
    await flushed
    expect(client.remove).toHaveBeenCalledTimes(3)
  })

  it.each(['cancel', 'delete'] as const)(
    'does not upload anything after a %s right after the start',
    async (action) => {
      const { uploads, client } = createUploads()
      const reply = uploads.start(share())
      await (action === 'cancel' ? uploads.cancel(TOPIC) : uploads.delete({ topic: TOPIC }))
      expect(await reply).toEqual({ ok: false, reason: 'cancelled' })
      expect(client.upload).not.toHaveBeenCalled()
      expect(await uploads.heldSeeds()).toEqual([])
    }
  )

  it('uploads once when the same share is started twice in a row', async () => {
    const { uploads, client } = createUploads()
    const first = uploads.start(share())
    const second = uploads.start(share())
    expect(await first).toEqual({ ok: false, reason: 'cancelled' })
    expect(await second).toMatchObject({ ok: true })
    expect(client.upload).toHaveBeenCalledTimes(1)
  })

  it('reports a delete the server refused', async () => {
    const client = fakeClient()
    client.remove.mockRejectedValue(new SeedRejectedError('not-pro', 'no account'))
    const { uploads } = createUploads(client)
    expect(await uploads.delete({ topic: TOPIC })).toEqual({ ok: false, reason: 'not-pro' })
  })

  it('lists the account and says which links this device knows', async () => {
    const other = 'e'.repeat(64)
    const client = fakeClient()
    const mine = {
      discoveryKey: discoveryHex(TOPIC),
      uploadId: 'u1',
      bytes: 5,
      expiresAt: EXPIRES_AT
    }
    client.list.mockResolvedValue({
      ...NO_SHARES,
      shares: [mine, { ...mine, discoveryKey: other, uploadId: 'u2', bytes: 7 }],
      used: 12
    })
    const { uploads } = createUploads(client)
    expect(await uploads.account([TOPIC])).toMatchObject({
      ok: true,
      links: [{ topic: TOPIC }, { topic: null, discoveryKey: other }],
      finishedUploads: [],
      used: 12,
      limit: 100
    })
  })

  it('does not ask the server for an account that does not exist', async () => {
    setAccountToken(null)
    const { uploads, client } = createUploads()
    expect(await uploads.account([])).toEqual({ ok: false, reason: 'not-pro' })
    expect(client.list).not.toHaveBeenCalled()
  })

  it('notices an upload that went online while the app was closed', async () => {
    const { client } = await pausedUpload()
    const [{ uploadId }] = client.upload.mock.calls[0]
    const stored = { discoveryKey: discoveryHex(TOPIC), bytes: 5, expiresAt: EXPIRES_AT }
    const { uploads, client: reopened } = createUploads()
    const finishedUploads = async (id: string) => {
      reopened.list.mockResolvedValue({ ...NO_SHARES, shares: [{ ...stored, uploadId: id }] })
      const reply = await uploads.account([])
      return reply.ok && reply.finishedUploads
    }
    expect(await finishedUploads('older')).toEqual([])
    expect(await finishedUploads(uploadId)).toEqual([TOPIC])
    await uploads.resume(TOPIC)
    expect(await finishedUploads(uploadId)).toEqual([])
  })
})
