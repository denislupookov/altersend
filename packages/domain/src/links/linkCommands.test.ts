import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  HeldSeed,
  RendererTransferEvent,
  SeedTransferReply,
  TransferRPC
} from '@altersend/core'
import { bindTransferApi, discardPendingProgress, type TransferApi } from '../transfer/binding'
import { useSubscriptionStore } from '../account/runtime/store'
import { initialTransferSessionState } from '../transfer/reducer'
import { dispatchToTransferStore, transferStore } from '../transfer/store'
import type { SelectedFile } from '../send/draftTypes'
import {
  cancelLinkUpload,
  deleteLink,
  keepLinkOnline,
  keepLinkOnlineIfItFits,
  loadHeldUploads,
  loadPlanSpace,
  refreshLinkAccount,
  refreshLinkAccountIfStale,
  resumeLinkUpload,
  retryLinkAccount,
  retryLinkUpload
} from './linkCommands'
import { getAccountLoad, initialLinksState } from './linkState'
import {
  bindLinksStorage,
  putUpload,
  readKeepOnline,
  rememberLink,
  savePlanSpace,
  useLinksStore
} from './linksStore'
import { accountSnapshot, DAY_MS, linkUpload, OTHER, savedLink, TOPIC } from './testing'

const EXPIRES_AT = Date.now() + 7 * DAY_MS
const FILE = { id: 'a', name: 'a.mov', path: '/a.mov', size: 1000, kind: 'file' } as SelectedFile

let emit: (event: RendererTransferEvent) => void

function bindWorker(worker: Partial<TransferRPC> = {}) {
  const fakes = {
    peersList: () => Promise.resolve([]),
    heldSeeds: vi.fn(() => Promise.resolve([] as HeldSeed[])),
    seedAccount: vi.fn(() => Promise.resolve({ ok: false as const, reason: 'failed' as const })),
    cancelSeed: vi.fn(() => Promise.resolve()),
    ...worker
  }
  bindTransferApi({
    worker: fakes as unknown as TransferRPC,
    startP2P: () => Promise.resolve(),
    onTransferEvent: (cb: typeof emit) => {
      emit = cb
      return () => {}
    }
  } as TransferApi)
  return fakes
}

const load = () => getAccountLoad(useLinksStore.getState())

function deferredUploads() {
  const replies: ((reply: SeedTransferReply) => void)[] = []
  const seedTransfer = vi.fn(
    () => new Promise<SeedTransferReply>((resolve) => replies.push(resolve))
  )
  return { replies, seedTransfer }
}

const held = (changes: Partial<HeldSeed> = {}): HeldSeed => ({
  topic: TOPIC,
  expiresInDays: 7,
  summary: linkUpload().summary,
  bytesTransferred: 460,
  totalBytes: 1000,
  holdEndsAt: Date.now() + DAY_MS,
  active: false,
  ...changes
})

const state = () => readKeepOnline(TOPIC)

beforeEach(() => {
  discardPendingProgress()
  useLinksStore.setState(initialLinksState, true)
  useSubscriptionStore.setState({ tokenAppliedAt: null })
  bindLinksStorage({ read: () => null, write: () => {} })
  transferStore.setState(
    { ...initialTransferSessionState, role: 'sender', topic: TOPIC, selectedFiles: [FILE] },
    true
  )
})

describe('keepLinkOnlineIfItFits', () => {
  const EMPTY = { links: [], uploads: [], finishedUploads: [], used: 0 }
  const space = (limit: number) =>
    vi.fn(() => Promise.resolve({ ok: true as const, ...EMPTY, limit }))

  it('starts once the bigger plan has room, although the last known space was too small', async () => {
    useLinksStore.setState({ account: accountSnapshot({ limit: 500 }) })
    useSubscriptionStore.setState({ tokenAppliedAt: Date.now() + 1 })
    const { seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer, seedAccount: space(5000) })

    expect(await keepLinkOnlineIfItFits(TOPIC)).toBe(true)
    expect(seedTransfer).toHaveBeenCalledWith(expect.objectContaining({ expiresInDays: 7 }))
    expect(state().phase).toBe('uploading')
  })

  it('starts nothing when the files are still too big', async () => {
    const { seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer, seedAccount: space(500) })

    expect(await keepLinkOnlineIfItFits(TOPIC)).toBe(false)
    expect(seedTransfer).not.toHaveBeenCalled()
  })

  it('tries anyway when the space is not known', async () => {
    useLinksStore.setState({ account: accountSnapshot({ limit: 500 }), isAccountStale: true })
    const { seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer })

    expect(await keepLinkOnlineIfItFits(TOPIC)).toBe(true)
    expect(seedTransfer).toHaveBeenCalled()
  })

  it('leaves a newer share alone', async () => {
    const { seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer, seedAccount: space(5000) })

    expect(await keepLinkOnlineIfItFits(OTHER)).toBe(true)
    expect(seedTransfer).not.toHaveBeenCalled()
  })
})

describe('keepLinkOnline', () => {
  it('uploads for the chosen number of days and lists the link', async () => {
    const { replies, seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer })
    const done = keepLinkOnline(1)
    expect(state()).toMatchObject({ phase: 'uploading', percent: 0 })
    expect(seedTransfer).toHaveBeenCalledWith({
      expiresInDays: 1,
      summary: { name: 'a.mov', moreCount: 0, fileCount: 1, textCount: 0, totalSize: 1000 }
    })
    replies[0]({ ok: true, expiresAt: EXPIRES_AT })
    await done
    expect(state()).toMatchObject({ phase: 'online', expiresAt: EXPIRES_AT })
    expect(useLinksStore.getState().uploads).toEqual({})
  })

  it('shows progress and waiting for the internet', async () => {
    vi.useFakeTimers()
    const { seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer })
    keepLinkOnline(7)
    emit({
      type: 'status',
      state: 'seed-progress',
      topic: TOPIC,
      bytesTransferred: 460,
      totalBytes: 1000
    })
    await vi.advanceTimersByTimeAsync(200)
    expect(state()).toMatchObject({ phase: 'uploading', percent: 46 })
    emit({ type: 'status', state: 'seed-waiting', topic: TOPIC })
    expect(state()).toMatchObject({ phase: 'waiting', percent: 46 })
    emit({
      type: 'status',
      state: 'seed-progress',
      topic: TOPIC,
      bytesTransferred: 1000,
      totalBytes: 1000
    })
    await vi.advanceTimersByTimeAsync(200)
    expect(state()).toMatchObject({ phase: 'uploading', percent: 99 })
    vi.useRealTimers()
  })

  it.each([
    ['not-pro', 'notPro'],
    ['over-quota', 'overQuota'],
    ['failed', 'uploadFailed']
  ] as const)('explains a %s refusal and allows another try', async (reason, failure) => {
    bindWorker({ seedTransfer: () => Promise.resolve({ ok: false, reason }) })
    await keepLinkOnline(7)
    expect(state()).toMatchObject({ phase: 'off', failure })
  })

  it('keeps an upload that can go on as paused', async () => {
    bindWorker({
      seedTransfer: () => Promise.resolve({ ok: false, reason: 'paused' }),
      heldSeeds: () => Promise.resolve([held()])
    })
    await keepLinkOnline(7)
    expect(state()).toMatchObject({ phase: 'paused', percent: 46, failure: null })
  })

  it('lists the link even when the session ended before the reply', async () => {
    const { replies, seedTransfer } = deferredUploads()
    bindWorker({ seedTransfer })
    const done = keepLinkOnline(7)
    dispatchToTransferStore({ type: 'clear_session' })
    replies[0]({ ok: true, expiresAt: EXPIRES_AT })
    await done
    expect(useLinksStore.getState().links.map(({ topic }) => topic)).toEqual([TOPIC])
  })

  it('ignores the late reply of a cancelled upload while a new one runs', async () => {
    const { replies, seedTransfer } = deferredUploads()
    const { cancelSeed } = bindWorker({ seedTransfer })
    const first = keepLinkOnline(7)
    await cancelLinkUpload(TOPIC)
    expect(cancelSeed).toHaveBeenCalledWith(TOPIC)
    expect(state().phase).toBe('off')
    keepLinkOnline(1)
    replies[0]({ ok: false, reason: 'cancelled' })
    await first
    expect(state().phase).toBe('uploading')
  })
})

describe('retryLinkUpload', () => {
  it('keeps the days the person picked', async () => {
    const seedTransfer = vi.fn(() => Promise.resolve({ ok: false as const, reason: 'failed' }))
    bindWorker({ seedTransfer } as unknown as Partial<TransferRPC>)
    await keepLinkOnline(1)
    expect(state()).toMatchObject({ phase: 'off', failure: 'uploadFailed' })

    await retryLinkUpload(TOPIC)
    expect(seedTransfer).toHaveBeenCalledTimes(2)
    expect(seedTransfer).toHaveBeenLastCalledWith(expect.objectContaining({ expiresInDays: 1 }))
  })

  it('goes on with a paused upload', async () => {
    const resumeSeed = vi.fn(() => Promise.resolve({ ok: true as const, expiresAt: EXPIRES_AT }))
    bindWorker({ resumeSeed, heldSeeds: () => Promise.resolve([held()]) })
    await loadHeldUploads()
    await retryLinkUpload(TOPIC)
    expect(resumeSeed).toHaveBeenCalledWith(TOPIC)
    expect(state().phase).toBe('online')
  })
})

describe('uploads from before', () => {
  it('show up as paused and go on', async () => {
    const resumeSeed = vi.fn(() => Promise.resolve({ ok: true as const, expiresAt: EXPIRES_AT }))
    bindWorker({ heldSeeds: () => Promise.resolve([held()]), resumeSeed })
    await loadHeldUploads()
    expect(state()).toMatchObject({ phase: 'paused', percent: 46 })
    await resumeLinkUpload(TOPIC)
    expect(resumeSeed).toHaveBeenCalledWith(TOPIC)
    expect(state().phase).toBe('online')
  })

  it('are followed when they are still running', async () => {
    const resumeSeed = vi.fn(() => Promise.resolve({ ok: true as const, expiresAt: EXPIRES_AT }))
    bindWorker({ heldSeeds: () => Promise.resolve([held({ active: true })]), resumeSeed })
    await loadHeldUploads()
    await vi.waitFor(() => expect(state().phase).toBe('online'))
  })

  it('disappear when nothing is held for them any more', async () => {
    bindWorker()
    putUpload(linkUpload({ phase: 'paused' }))
    await loadHeldUploads()
    expect(useLinksStore.getState().uploads).toEqual({})
  })
})

describe('deleteLink', () => {
  const account = accountSnapshot({
    links: [
      { topic: TOPIC, discoveryKey: 'd1', bytes: 400, expiresAt: EXPIRES_AT },
      { topic: null, discoveryKey: OTHER, bytes: 100, expiresAt: EXPIRES_AT }
    ],
    used: 500
  })

  it('takes the link off the list and frees its space', async () => {
    const removeSeed = vi.fn(() => Promise.resolve({ ok: true as const, pending: true }))
    bindWorker({ removeSeed })
    rememberLink(savedLink())
    useLinksStore.setState({ account })
    expect(await deleteLink({ topic: TOPIC })).toBe(true)
    expect(removeSeed).toHaveBeenCalledWith({ topic: TOPIC })
    expect(state().phase).toBe('off')
    expect(useLinksStore.getState().account).toMatchObject({ used: 100, links: [{ topic: null }] })
  })

  it('deletes a link that another device made', async () => {
    const removeSeed = vi.fn(() => Promise.resolve({ ok: true as const, pending: true }))
    bindWorker({ removeSeed })
    useLinksStore.setState({ account })
    await deleteLink({ discoveryKey: OTHER })
    expect(useLinksStore.getState().account).toMatchObject({ used: 400, links: [{ topic: TOPIC }] })
  })

  it('keeps the link when the server refuses', async () => {
    bindWorker({ removeSeed: () => Promise.resolve({ ok: false, reason: 'not-pro' }) })
    rememberLink(savedLink())
    expect(await deleteLink({ topic: TOPIC })).toBe(false)
    expect(state()).toMatchObject({ phase: 'online', failure: 'deleteFailed' })
  })
})

describe('deleteLink and what is left on the screen', () => {
  it('leaves no frozen upload behind when the server refuses', async () => {
    bindWorker({ removeSeed: () => Promise.resolve({ ok: false, reason: 'not-pro' }) })
    putUpload(linkUpload())
    expect(await deleteLink({ topic: TOPIC })).toBe(false)
    expect(state()).toMatchObject({ phase: 'off', failure: 'deleteFailed' })
  })

  it('stops saying there is no space once something was deleted', async () => {
    bindWorker({ removeSeed: () => Promise.resolve({ ok: true, pending: true }) })
    useLinksStore.setState({ failures: { [TOPIC]: 'overQuota' } })
    rememberLink(savedLink({ topic: OTHER }))
    await deleteLink({ topic: OTHER })
    expect(state().failure).toBeNull()
  })
})

describe('refreshLinkAccount', () => {
  const reply = {
    ok: true as const,
    links: [],
    uploads: [],
    finishedUploads: [],
    used: 7,
    limit: 10
  }

  it('asks for the links this device knows', async () => {
    const seedAccount = vi.fn(() => Promise.resolve(reply))
    bindWorker({ seedAccount })
    rememberLink(savedLink())
    await refreshLinkAccount()
    expect(seedAccount).toHaveBeenCalledWith([TOPIC])
    expect(useLinksStore.getState()).toMatchObject({
      account: { used: 7, limit: 10 },
      isAccountStale: false
    })
  })

  it('closes an upload that went online while the app was closed', async () => {
    const seedAccount = vi.fn().mockResolvedValueOnce({ ...reply, finishedUploads: [TOPIC] })
    seedAccount.mockResolvedValue(reply)
    const resumeSeed = vi.fn(() => Promise.resolve({ ok: true as const, expiresAt: EXPIRES_AT }))
    bindWorker({ seedAccount, resumeSeed, heldSeeds: () => Promise.resolve([held()]) })
    await loadHeldUploads()
    await refreshLinkAccount()
    await vi.waitFor(() => expect(state().phase).toBe('online'))
    expect(useLinksStore.getState().links).toMatchObject([{ topic: TOPIC, expiresAt: EXPIRES_AT }])
  })

  it('asks once when two screens need it at the same time', async () => {
    const seedAccount = vi.fn(() => Promise.resolve(reply))
    bindWorker({ seedAccount })
    await Promise.all([refreshLinkAccountIfStale(), refreshLinkAccountIfStale()])
    expect(seedAccount).toHaveBeenCalledTimes(1)
  })

  it('asks again when another code was entered', async () => {
    const seedAccount = vi.fn(() => Promise.resolve(reply))
    bindWorker({ seedAccount })
    await refreshLinkAccountIfStale()
    await refreshLinkAccountIfStale()
    expect(seedAccount).toHaveBeenCalledTimes(1)
    useSubscriptionStore.setState({ tokenAppliedAt: Date.now() + 1 })
    await refreshLinkAccountIfStale()
    expect(seedAccount).toHaveBeenCalledTimes(2)
  })

  it('says when the server cannot be reached and does not ask again on every screen', async () => {
    const { seedAccount } = bindWorker()
    await Promise.all([refreshLinkAccountIfStale(), refreshLinkAccountIfStale()])
    await refreshLinkAccountIfStale()
    expect(seedAccount).toHaveBeenCalledTimes(1)
    expect(load()).toBe('failed')
  })

  it('loads again when the person tries again', async () => {
    const seedAccount = vi.fn().mockResolvedValueOnce({ ok: false, reason: 'failed' })
    seedAccount.mockResolvedValue(reply)
    bindWorker({ seedAccount })
    await refreshLinkAccount()
    const retrying = retryLinkAccount()
    expect(load()).toBe('loading')
    await retrying
    expect(load()).toBe('idle')
    expect(useLinksStore.getState().account).toMatchObject({ used: 7 })
  })

  it.each(['not-pro', 'unavailable'] as const)('has nothing to load when %s', async (reason) => {
    bindWorker({ seedAccount: () => Promise.resolve({ ok: false, reason }) })
    await refreshLinkAccount()
    expect(load()).toBe('idle')
  })

  it('keeps the last numbers without internet', async () => {
    const seedAccount = vi.fn().mockResolvedValueOnce(reply)
    seedAccount.mockResolvedValueOnce({ ok: false, reason: 'failed' })
    bindWorker({ seedAccount })
    await refreshLinkAccount()
    await refreshLinkAccount()
    expect(useLinksStore.getState()).toMatchObject({ account: { used: 7 }, isAccountStale: true })
    expect(load()).toBe('idle')
  })
})

describe('loadPlanSpace', () => {
  it('asks once after each start', async () => {
    const seedPlanLimits = vi.fn(() => Promise.resolve({ pro: 5, max: 50 }))
    bindWorker({ seedPlanLimits })
    await loadPlanSpace()
    await loadPlanSpace()
    expect(seedPlanLimits).toHaveBeenCalledTimes(1)
    expect(useLinksStore.getState().planSpace).toEqual({ pro: 5, max: 50 })
  })

  it('keeps the last sizes when nobody answers, and asks again', async () => {
    savePlanSpace({ pro: 5, max: 50 })
    useLinksStore.setState({ isPlanSpaceStale: true })
    bindWorker({ seedPlanLimits: () => Promise.resolve(null) })
    await loadPlanSpace()
    expect(useLinksStore.getState()).toMatchObject({
      planSpace: { pro: 5, max: 50 },
      isPlanSpaceStale: true
    })
  })
})
