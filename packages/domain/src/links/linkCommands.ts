import {
  DEFAULT_SEED_EXPIRY_DAYS,
  type RemoveSeedInput,
  type RemoveSeedReply,
  type SeedExpiryDays,
  type SeedTransferReply
} from '@altersend/core'
import { useSubscriptionStore } from '../account/runtime/store'
import { getTransferApi, reportError, whenTransferReady } from '../transfer/binding'
import { transferStore } from '../transfer/store'
import { getRoom } from './linkSpace'
import { summarizeLink } from './savedLink'
import { uploadFailure } from './linkState'
import {
  bindLinksStorage,
  changeUpload,
  chooseDays,
  clearSpaceFailures,
  forgetLink,
  putUpload,
  rememberLink,
  removeUpload,
  saveAccount,
  savePlanSpace,
  setDeleting,
  setLinkFailure,
  useLinksStore,
  type LinksStorage
} from './linksStore'

const ACCOUNT_FRESH_MS = 20_000

export function startLinks(storage: LinksStorage): void {
  bindLinksStorage(storage)
  whenTransferReady()
    .then(loadHeldUploads)
    .catch((error: unknown) => reportError('startLinks', error))
}

async function finishUpload(topic: string, sending: Promise<SeedTransferReply>): Promise<void> {
  let reply: SeedTransferReply
  try {
    reply = await sending
  } catch (error) {
    reportError('keepLinkOnline', error)
    reply = { ok: false, reason: 'failed' }
  }
  if (!reply.ok && reply.reason === 'cancelled') return

  const upload = useLinksStore.getState().uploads[topic]
  if (reply.ok) {
    if (upload) {
      const { expiresAt } = reply
      rememberLink({ ...upload.summary, topic, expiresAt, savedAt: Date.now() })
    }
    removeUpload(topic)
    await refreshLinkAccount()
    return
  }

  setLinkFailure(topic, uploadFailure(reply.reason))
  changeUpload(topic, { phase: 'paused' })
  await loadHeldUploads()
  if (reply.reason === 'over-quota') await refreshLinkAccount()
}

export async function keepLinkOnline(expiresInDays: SeedExpiryDays): Promise<void> {
  const { topic, selectedFiles } = transferStore.getState()
  if (!topic || useLinksStore.getState().uploads[topic]) return
  const summary = summarizeLink(selectedFiles)
  setLinkFailure(topic, null)
  chooseDays(topic, expiresInDays)
  putUpload({
    topic,
    summary,
    phase: 'uploading',
    bytesTransferred: 0,
    totalBytes: summary.totalSize
  })
  await finishUpload(topic, getTransferApi().worker.seedTransfer({ expiresInDays, summary }))
}

export async function keepLinkOnlineIfItFits(topic: string): Promise<boolean> {
  await refreshLinkAccountIfStale()
  const { topic: sharedTopic, selectedFiles } = transferStore.getState()
  if (sharedTopic !== topic) return true

  const { account, isAccountStale } = useLinksStore.getState()
  const { totalSize } = summarizeLink(selectedFiles)
  if (!isAccountStale && getRoom(totalSize, account) !== 'fits') return false

  keepLinkOnline(DEFAULT_SEED_EXPIRY_DAYS).catch((error: unknown) =>
    reportError('keepLinkOnline', error)
  )
  return true
}

export async function resumeLinkUpload(topic: string): Promise<void> {
  if (useLinksStore.getState().uploads[topic]?.phase !== 'paused') return
  setLinkFailure(topic, null)
  changeUpload(topic, { phase: 'uploading' })
  await finishUpload(topic, getTransferApi().worker.resumeSeed(topic))
}

export async function retryLinkUpload(topic: string): Promise<void> {
  const { uploads, chosenDays } = useLinksStore.getState()
  if (uploads[topic]) return resumeLinkUpload(topic)
  await keepLinkOnline(chosenDays[topic] ?? DEFAULT_SEED_EXPIRY_DAYS)
}

export async function pauseLinkUpload(topic: string): Promise<void> {
  try {
    await getTransferApi().worker.pauseSeed(topic)
  } catch (error) {
    reportError('pauseLinkUpload', error)
  }
}

export async function cancelLinkUpload(topic: string): Promise<void> {
  setLinkFailure(topic, null)
  removeUpload(topic)
  try {
    await getTransferApi().worker.cancelSeed(topic)
    await refreshLinkAccount()
  } catch (error) {
    reportError('cancelLinkUpload', error)
  }
}

export async function loadHeldUploads(): Promise<void> {
  try {
    const held = await getTransferApi().worker.heldSeeds()
    const { uploads } = useLinksStore.getState()
    const heldTopics = new Set(held.map(({ topic }) => topic))
    for (const upload of Object.values(uploads)) {
      if (upload.phase === 'paused' && !heldTopics.has(upload.topic)) removeUpload(upload.topic)
    }
    for (const { topic, summary, bytesTransferred, totalBytes, active } of held) {
      if (uploads[topic] && uploads[topic].phase !== 'paused') continue
      const phase = active ? 'uploading' : 'paused'
      putUpload({ topic, summary, bytesTransferred, totalBytes, phase })
      if (!active) continue
      finishUpload(topic, getTransferApi().worker.resumeSeed(topic)).catch((error: unknown) =>
        reportError('followUpload', error)
      )
    }
  } catch (error) {
    reportError('loadHeldUploads', error)
  }
}

async function requestDelete(input: RemoveSeedInput): Promise<RemoveSeedReply> {
  try {
    return await getTransferApi().worker.removeSeed(input)
  } catch (error) {
    reportError('deleteLink', error)
    return { ok: false, reason: 'failed' }
  }
}

function forgetDeleted(input: RemoveSeedInput): void {
  if ('topic' in input) {
    forgetLink(input.topic)
    removeUpload(input.topic)
  }
  const { account } = useLinksStore.getState()
  if (!account) return
  const isDeleted = (entry: { topic: string | null; discoveryKey: string }) =>
    'topic' in input ? entry.topic === input.topic : entry.discoveryKey === input.discoveryKey
  const freed = [...account.links, ...account.uploads]
    .filter(isDeleted)
    .reduce((total, { bytes }) => total + bytes, 0)
  saveAccount({
    ...account,
    links: account.links.filter((entry) => !isDeleted(entry)),
    uploads: account.uploads.filter((entry) => !isDeleted(entry)),
    used: Math.max(0, account.used - freed)
  })
}

export async function deleteLink(input: RemoveSeedInput): Promise<boolean> {
  const id = 'topic' in input ? input.topic : input.discoveryKey
  if (useLinksStore.getState().deleting.includes(id)) return true
  setLinkFailure(id, null)
  setDeleting(id, true)
  const reply = await requestDelete(input)
  setDeleting(id, false)
  if (!reply.ok) {
    setLinkFailure(id, 'deleteFailed')
    changeUpload(id, { phase: 'paused' })
    await loadHeldUploads()
    return false
  }
  forgetDeleted(input)
  clearSpaceFailures()
  if (!reply.pending) await refreshLinkAccount()
  return true
}

let refreshing: Promise<void> | null = null

export function refreshLinkAccount(): Promise<void> {
  const next = (refreshing ?? Promise.resolve()).then(loadAccount).finally(() => {
    if (refreshing === next) refreshing = null
  })
  refreshing = next
  return next
}

export function retryLinkAccount(): Promise<void> {
  useLinksStore.setState({ accountLoad: 'loading' })
  return refreshLinkAccount()
}

function wasAccountChecked(): boolean {
  const { tokenAppliedAt } = useSubscriptionStore.getState()
  const freshSince = Math.max(Date.now() - ACCOUNT_FRESH_MS, tokenAppliedAt ?? 0)
  return useLinksStore.getState().accountCheckedAt >= freshSince
}

export async function refreshLinkAccountIfStale(): Promise<void> {
  await refreshing
  if (!wasAccountChecked()) await (refreshing ?? refreshLinkAccount())
}

function closeFinishedUpload(topic: string): void {
  resumeLinkUpload(topic).catch((error: unknown) => reportError('closeFinishedUpload', error))
}

async function loadAccount(): Promise<void> {
  const syncedAt = Date.now()
  const { links, accountLoad } = useLinksStore.getState()
  const topics = links.map(({ topic }) => topic)
  if (accountLoad === 'idle') useLinksStore.setState({ accountLoad: 'loading' })
  try {
    const reply = await getTransferApi().worker.seedAccount(topics)
    if (reply.ok) {
      const { uploads, finishedUploads, used, limit } = reply
      saveAccount({ links: reply.links, uploads, used, limit, syncedAt }, syncedAt)
      finishedUploads.forEach(closeFinishedUpload)
      return
    }
    if (reply.reason === 'not-pro' || reply.reason === 'unavailable') {
      return saveAccount(null, syncedAt)
    }
  } catch (error) {
    reportError('refreshLinkAccount', error)
  }
  useLinksStore.setState({
    isAccountStale: true,
    accountLoad: 'failed',
    accountCheckedAt: Date.now()
  })
}

export async function loadPlanSpace(): Promise<void> {
  if (!useLinksStore.getState().isPlanSpaceStale) return
  try {
    const limits = await getTransferApi().worker.seedPlanLimits()
    if (limits) savePlanSpace(limits)
  } catch (error) {
    reportError('loadPlanSpace', error)
  }
}

export async function canKeepLinksOnline(): Promise<boolean> {
  try {
    return await getTransferApi().worker.canSeed()
  } catch (error) {
    reportError('canKeepLinksOnline', error)
    return false
  }
}
