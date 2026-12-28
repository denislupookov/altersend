export type LinkUrlAction = 'open' | 'resume'

export interface LinkUrl {
  action: LinkUrlAction
  topic: string
}

const LINK_URL = /:\/\/links\?(open|resume)=([a-f0-9]{64})$/

export function buildLinkUrl(action: LinkUrlAction, topic: string): string {
  return `altersend://links?${action}=${topic}`
}

export function parseLinkUrl(url: string): LinkUrl | null {
  const match = LINK_URL.exec(url)
  return match ? { action: match[1] as LinkUrlAction, topic: match[2] } : null
}
