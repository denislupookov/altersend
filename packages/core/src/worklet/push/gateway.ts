import c from 'compact-encoding'
import ProtomuxRpcClient from 'protomux-rpc-client'
import { acquireDht, releaseDht } from '../relay/dht'
import { forwardPushRequestEncoding, type ForwardPushRequest } from './encoding'

const FORWARD_PUSH_METHOD = 'forward-push'
const REQUEST_TIMEOUT_MS = 15_000

export async function forwardPush(
  gatewayKeys: readonly Uint8Array[],
  request: ForwardPushRequest,
  signal: AbortSignal
): Promise<boolean> {
  if (gatewayKeys.length === 0 || signal.aborted) return false
  const dht = acquireDht()
  try {
    const client = new ProtomuxRpcClient(dht, { requestTimeout: REQUEST_TIMEOUT_MS })
    const closeClient = () =>
      client.close().catch((err: unknown) => console.warn('[push] client close failed', err))
    signal.addEventListener('abort', closeClient)
    try {
      for (const key of gatewayKeys) {
        if (signal.aborted) return false
        if (await requestPush(client, key, request)) return true
      }
      return false
    } finally {
      signal.removeEventListener('abort', closeClient)
      await closeClient()
    }
  } finally {
    await releaseDht()
  }
}

async function requestPush(
  client: ProtomuxRpcClient,
  key: Uint8Array,
  request: ForwardPushRequest
): Promise<boolean> {
  try {
    await client.makeRequest(key, FORWARD_PUSH_METHOD, request, {
      requestEncoding: forwardPushRequestEncoding,
      responseEncoding: c.none
    })
    return true
  } catch (err) {
    console.warn('[push] gateway request failed', err)
    return false
  }
}
