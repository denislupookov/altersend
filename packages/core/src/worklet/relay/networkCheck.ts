import { acquireDht, releaseDht } from './dht'
import type { NetworkCheckReply } from '../rpc/protocol'

const TIMEOUT_MS = 12000

export interface NetworkNode {
  readonly online: boolean
  readonly randomized: boolean
  readonly stats: { requests: { responses: number } }
  fullyBootstrapped(): Promise<void>
}

function bootstrapWithin(node: NetworkNode, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms)
  })
  const settled = node.fullyBootstrapped().catch((err: unknown) => {
    console.warn('[network] bootstrap failed', err)
  })
  return Promise.race([settled, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

async function inspect(node: NetworkNode): Promise<NetworkCheckReply> {
  await bootstrapWithin(node, TIMEOUT_MS)
  const answered = node.stats.requests.responses > 0
  if (!answered || !node.online) return { status: 'offline' }
  return { status: node.randomized ? 'limited' : 'direct' }
}

export async function checkNetwork(running: NetworkNode | null): Promise<NetworkCheckReply> {
  if (running) return inspect(running)
  try {
    return await inspect(acquireDht())
  } finally {
    await releaseDht()
  }
}
