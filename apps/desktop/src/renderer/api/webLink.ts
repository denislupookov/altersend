import { buildJoinCode, buildWebReceiveUrl } from '@altersend/domain'

export const webBaseUrl = import.meta.env.VITE_WEB_URL as string | undefined

export function copyWebLink(topic: string, expiresAt: number | null): Promise<void> {
  return navigator.clipboard.writeText(buildWebReceiveUrl(topic, webBaseUrl, expiresAt))
}

export function copyJoinCode(topic: string, expiresAt: number | null): Promise<void> {
  return navigator.clipboard.writeText(buildJoinCode(topic, expiresAt))
}
