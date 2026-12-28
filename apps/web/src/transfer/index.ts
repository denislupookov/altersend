import './sodium-patch'
import b4a from 'b4a'
import crypto from 'hypercore-crypto'
import { hasLinkExpired, type JoinLink } from '@altersend/domain'
import {
  connectErrorCode,
  fetchRelayLimit,
  findPeers,
  openRelay,
  relayReady,
  relayUrls
} from './relay'
import { waitForOffers } from './session'
import type { ConnectHandlers, Connection, Peer } from './types'

export { connectErrorCode } from './relay'
export type { ConnectHandlers, Connection } from './types'

const LIMIT_RECHECK_MS = [1500, 4000, 9000]

function watchRelayLimit(
  url: string,
  cid: string,
  connection: Connection,
  handlers: ConnectHandlers,
  signal?: AbortSignal
): void {
  const timers = LIMIT_RECHECK_MS.map((delay) =>
    setTimeout(() => {
      if (signal?.aborted) return
      fetchRelayLimit(url, cid)
        .then((bytes) => {
          if (signal?.aborted) return
          if (bytes === null || bytes <= (connection.maxTransferBytes ?? 0)) return
          connection.maxTransferBytes = bytes
          handlers.onLimit?.(bytes)
        })
        .catch((err) => console.warn('Relay limit re-check failed', err))
    }, delay)
  )

  signal?.addEventListener('abort', () => {
    for (const timer of timers) clearTimeout(timer)
  })
}

async function connectToSender(
  peers: Peer[],
  attempt: (peer: Peer) => Promise<Connection>
): Promise<Connection> {
  let lastError: unknown = new Error('senderNotFound')
  for (const peer of peers) {
    try {
      return await attempt(peer)
    } catch (err) {
      if (connectErrorCode(err) === 'nothingShared') throw err
      lastError = err
    }
  }
  throw lastError
}

export async function connect(
  link: JoinLink,
  handlers: ConnectHandlers,
  signal?: AbortSignal
): Promise<Connection> {
  const throwIfAborted = () => {
    if (signal?.aborted) throw new DOMException('Connect cancelled', 'AbortError')
  }
  throwIfAborted()

  const topicHex = link.topic
  const isExpired = hasLinkExpired(link.expiresAt)
  const discovery = crypto.discoveryKey(b4a.from(topicHex, 'hex'))
  const urls = relayUrls()
  const tried = new Set<string>()
  let lastError: unknown = new Error('relayUnreachable')

  while (tried.size < urls.length) {
    throwIfAborted()
    handlers.onStatus?.('relay')
    const remaining = urls.filter((candidate) => !tried.has(candidate))
    const { dht, teardown, url, cid } = await openRelay(remaining)
    tried.add(url)
    const onAbort = () => teardown()
    signal?.addEventListener('abort', onAbort, { once: true })

    try {
      throwIfAborted()
      const limit = fetchRelayLimit(url)
      await relayReady(dht)
      throwIfAborted()

      handlers.onStatus?.('finding')
      const peers = await findPeers(dht, discovery, link.expiresAt !== null)
      throwIfAborted()

      const connection = await connectToSender(peers, (peer) =>
        waitForOffers(dht, peer, topicHex, teardown, handlers, { cid, host: url })
      )
      connection.maxTransferBytes = await limit

      watchRelayLimit(url, cid, connection, handlers, signal)
      return connection
    } catch (err) {
      teardown()
      if (signal?.aborted || isExpired) throw err
      lastError = err
      if (tried.size < urls.length) console.warn('Relay attempt failed, trying next', url, err)
    } finally {
      signal?.removeEventListener('abort', onAbort)
    }
  }

  throw lastError
}
