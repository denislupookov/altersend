const PUSH_INVITE_PATH = 'push-invite'
const PAYLOAD_PARAM = /[?&]payload=([^&#]+)/

export function pushInviteUrl(payload: string): string {
  return `altersend://${PUSH_INVITE_PATH}?payload=${encodeURIComponent(payload)}`
}

export function isPushInviteUrl(url: string): boolean {
  return url.includes(PUSH_INVITE_PATH) && PAYLOAD_PARAM.test(url)
}

export function pushInvitePayload(url: string): string | null {
  if (!isPushInviteUrl(url)) return null
  const match = PAYLOAD_PARAM.exec(url)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}
