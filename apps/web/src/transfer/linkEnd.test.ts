import { describe, expect, it } from 'vitest'
import { linkEndFor } from './linkEnd'

const HOUR = 60 * 60 * 1000
const online = () => Date.now() + HOUR
const expired = () => Date.now() - HOUR

describe('linkEndFor', () => {
  it('says the link is gone when nobody answers for it', () => {
    expect(linkEndFor(new Error('senderNotFound'), online())).toBe('gone')
  })

  it('says the link is gone when only an old address of the sender is left', () => {
    expect(linkEndFor(new Error('PEER_CONNECTION_FAILED'), online())).toBe('gone')
  })

  it('does not blame the link when the relay cannot be reached', () => {
    expect(linkEndFor(new Error('relayUnreachable'), online())).toBeNull()
    expect(linkEndFor(new Error('relayUnreachable'), expired())).toBeNull()
  })

  it('does not call a link gone while its sender still answers', () => {
    expect(linkEndFor(new Error('nothingShared'), online())).toBeNull()
  })

  it('says an old link has expired whatever the connection did', () => {
    expect(linkEndFor(new Error('nothingShared'), expired())).toBe('expired')
    expect(linkEndFor(new Error('PEER_CONNECTION_FAILED'), expired())).toBe('expired')
  })

  it('leaves links without an end date alone', () => {
    expect(linkEndFor(new Error('senderNotFound'), null)).toBeNull()
    expect(linkEndFor(new Error('PEER_CONNECTION_FAILED'), null)).toBeNull()
  })
})
