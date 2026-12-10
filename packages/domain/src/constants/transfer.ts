import { MAX_FILES_PER_TRANSFER, MAX_TEXT_CONTENT_LEN } from '@altersend/core'

export const WEB_LINK_MAX_BYTES = 1024 ** 3

export const WEB_LINK_MAX_LABEL = `${WEB_LINK_MAX_BYTES / 1024 ** 3} GB`

export const NATIVE_RELAY_MAX_BYTES = 1024 ** 3

export const NATIVE_RELAY_MAX_LABEL = `${NATIVE_RELAY_MAX_BYTES / 1024 ** 3} GB`

export function exceedsWebLinkLimit(totalSize: number, pro = false): boolean {
  return !pro && totalSize > WEB_LINK_MAX_BYTES
}

export function exceedsFileCountLimit(fileCount: number): boolean {
  return fileCount > MAX_FILES_PER_TRANSFER
}

/** A receiver rejects a longer text snippet, and with it the whole share. */
export function exceedsTextContentLimit(content: string): boolean {
  return content.length > MAX_TEXT_CONTENT_LEN
}
