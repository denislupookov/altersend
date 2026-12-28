import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findPeers } from './relay'
import type { Peer, RelayDHT } from './types'

const DISCOVERY = new Uint8Array(32)
const SENDER: Peer = { publicKey: new Uint8Array(32).fill(7) }

function dhtAnswering(answers: Peer[][]) {
  const lookup = vi.fn(() => {
    const peers = answers.shift() ?? []
    const query = {
      on(event: string, listener: (value?: unknown) => void) {
        if (event === 'data') listener({ peers })
        if (event === 'close') listener()
        return query
      }
    }
    return query
  })
  return { dht: { lookup } as unknown as RelayDHT, lookup }
}

async function settle<T>(result: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync()
  return result
}

describe('findPeers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns as soon as the sender is found', async () => {
    const { dht, lookup } = dhtAnswering([[], [SENDER]])
    expect(await settle(findPeers(dht, DISCOVERY, true))).toEqual([SENDER])
    expect(lookup).toHaveBeenCalledTimes(2)
  })

  it('moves on quickly when a link that is kept online has nobody behind it', async () => {
    const { dht, lookup } = dhtAnswering([])
    expect(await settle(findPeers(dht, DISCOVERY, true))).toEqual([])
    expect(lookup).toHaveBeenCalledTimes(4)
  })

  it('waits longer for a sender who may still open the app', async () => {
    const { dht, lookup } = dhtAnswering([])
    expect(await settle(findPeers(dht, DISCOVERY, false))).toEqual([])
    expect(lookup).toHaveBeenCalledTimes(15)
  })
})
