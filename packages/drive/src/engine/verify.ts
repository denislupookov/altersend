import { chunkRange } from './chunker'

export const MAX_VERIFY_BATCH = 1024

const VERIFY_BATCH_BYTES = 256 * 1024 * 1024

/** First batch is a single chunk with a short timeout: it doubles as a capability probe for older senders. */
export const VERIFY_PROBE_TIMEOUT_MS = 15_000

export const VERIFY_BATCH_TIMEOUT_MS = 120_000

export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0')
  return out
}

function verifyBatchSize(chunkSize: number): number {
  return Math.max(1, Math.min(MAX_VERIFY_BATCH, Math.floor(VERIFY_BATCH_BYTES / chunkSize)))
}

export function verifyBatches(indices: number[], chunkSize: number): number[][] {
  if (indices.length === 0) return []
  const batches: number[][] = [indices.slice(0, 1)]
  const step = verifyBatchSize(chunkSize)
  for (let i = 1; i < indices.length; i += step) batches.push(indices.slice(i, i + step))
  return batches
}

export async function digestChunks(
  indices: number[],
  size: number,
  chunkSize: number,
  read: (offset: number, length: number) => Promise<Uint8Array>,
  digest: (data: Uint8Array) => Uint8Array
): Promise<string[]> {
  const out: string[] = []
  for (const index of indices) {
    const { offset, length } = chunkRange(index, size, chunkSize)
    out.push(toHex(digest(await read(offset, length))))
  }
  return out
}
