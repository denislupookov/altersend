import { exceedsWebLinkLimit } from '../constants/transfer'
import { buildJoinCode, buildWebReceiveUrl } from '../receive/joinCode'

export interface ShareLinkInput {
  topic: string
  totalSize: number
  isPro: boolean
  expiresAt: number | null
  baseUrl?: string
}

export interface ShareLink {
  code: string
  link: string
  needsPro: boolean
}

export function getShareLink({
  topic,
  totalSize,
  isPro,
  expiresAt,
  baseUrl
}: ShareLinkInput): ShareLink {
  const needsPro = expiresAt === null && exceedsWebLinkLimit(totalSize, isPro)
  if (!topic) return { code: '', link: '', needsPro }
  return {
    code: buildJoinCode(topic, expiresAt),
    link: needsPro ? '' : buildWebReceiveUrl(topic, baseUrl, expiresAt),
    needsPro
  }
}
