import { CompactReader } from './CompactReader'

export interface DecodedPushPayload {
  topic: string
  sealed: string
}

function bytesFromBase64(value: string): Uint8Array {
  const binary = atob(value)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function base64FromBytes(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function hexFromBytes(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function decodePushPayload(base64: string): DecodedPushPayload | null {
  try {
    const reader = new CompactReader(bytesFromBase64(base64))
    const version = reader.uint()
    const sealed = reader.buffer()
    const topic = reader.buffer()
    if (version === null || !sealed || !topic) return null
    return { topic: hexFromBytes(topic), sealed: base64FromBytes(sealed) }
  } catch {
    return null
  }
}
