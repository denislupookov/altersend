import b4a from 'b4a'

export const DEFAULT_SEEDER_KEY = '9de8d338c13c0ee308c30595b5a1cee2001bdb65866bdad1ea07791fd7fdb52d'
const KEY_HEX_LENGTH = 64

const servingKeys = new Set<string>()
let publicKey: Uint8Array | null = null
let lastToken: string | null = null

function isKeyHex(text: string): boolean {
  return text.length === KEY_HEX_LENGTH && /^[0-9a-f]+$/i.test(text)
}

export function configureSeeder(keyHex: string | undefined): void {
  const trimmed = keyHex?.trim()
  if (!trimmed) return

  if (!isKeyHex(trimmed)) {
    console.warn('[seed] ignoring malformed seeder public key')
    return
  }

  publicKey = b4a.from(trimmed, 'hex')
}

export function seederPublicKey(): Uint8Array | null {
  return publicKey
}

export function addServingKey(keyHex: string | undefined): void {
  if (keyHex && isKeyHex(keyHex)) servingKeys.add(keyHex)
}

export function isSeeder(peerKeyHex: string): boolean {
  return servingKeys.has(peerKeyHex)
}

export function seedingAvailable(): boolean {
  return publicKey !== null
}

export function setAccountToken(token: string | null): void {
  lastToken = token
}

export function accountToken(): string | null {
  return lastToken
}
