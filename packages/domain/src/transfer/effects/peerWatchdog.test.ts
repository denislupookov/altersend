import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NetworkCheckReply, TransferRPC } from '@altersend/core'
import { bindTransferApi, type TransferApi } from '../binding'
import { initialTransferSessionState } from '../reducer'
import { dispatchToTransferStore, transferStore } from '../store'
import { TRANSFER_ERROR_CODES } from '../types'
import { startPeerWatchdog } from './peerWatchdog'

const TOPIC = 'b'.repeat(64)
const DAY = 86_400_000

let stop: () => void
let status: NetworkCheckReply['status']
const checkNetwork = vi.fn(() => Promise.resolve({ status }))
const disconnect = vi.fn(() => Promise.resolve())

const join = (linkExpiresAt: number | null) =>
  dispatchToTransferStore({ type: 'join_requested', topic: TOPIC, linkExpiresAt })

const errorCode = () => transferStore.getState().errorCode

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  status = 'direct'
  bindTransferApi({
    worker: { checkNetwork, disconnect } as unknown as TransferRPC,
    startP2P: () => Promise.resolve(),
    onTransferEvent: () => () => {}
  } as TransferApi)
  transferStore.setState(initialTransferSessionState)
  stop = startPeerWatchdog()
})

afterEach(() => {
  stop()
  vi.useRealTimers()
})

describe('peer watchdog', () => {
  it('gives a code a minute', async () => {
    join(null)
    await vi.advanceTimersByTimeAsync(59_000)
    expect(errorCode()).toBeNull()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(errorCode()).toBe(TRANSFER_ERROR_CODES.peerUnreachable)
    expect(checkNetwork).not.toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('gives up sooner on a link that already ran out', async () => {
    join(Date.now() - DAY)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(errorCode()).toBe(TRANSFER_ERROR_CODES.peerUnreachable)
  })

  it('gives a link that is kept online half a minute', async () => {
    join(Date.now() + DAY)
    await vi.advanceTimersByTimeAsync(29_000)
    expect(errorCode()).toBeNull()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(errorCode()).toBe(TRANSFER_ERROR_CODES.peerUnreachable)
  })

  it('calls a link gone only when this device is online', async () => {
    join(Date.now() + DAY)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(errorCode()).toBe(TRANSFER_ERROR_CODES.peerUnreachable)

    status = 'offline'
    join(Date.now() + DAY)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(errorCode()).toBe(TRANSFER_ERROR_CODES.offline)
  })

  it('stays quiet when the person leaves during the check', async () => {
    let answer = (_reply: NetworkCheckReply) => {}
    checkNetwork.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    join(Date.now() + DAY)
    await vi.advanceTimersByTimeAsync(30_000)
    dispatchToTransferStore({ type: 'clear_session' })
    answer({ status: 'offline' })
    await vi.advanceTimersByTimeAsync(0)
    expect(errorCode()).toBeNull()
    expect(disconnect).not.toHaveBeenCalled()
  })
})
