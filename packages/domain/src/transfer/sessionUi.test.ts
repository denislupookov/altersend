import { describe, expect, it } from 'vitest'
import { canLeaveFreely, getLeaveCopy } from './sessionUi'

const t = (key: string) => key

describe('leaving a session', () => {
  it.each([
    [null, 'off', true],
    ['sender', 'off', false],
    ['sender', 'uploading', false],
    ['sender', 'paused', false],
    ['sender', 'online', true],
    ['receiver', 'off', false]
  ] as const)('as %s with the link %s asks nothing: %s', (role, phase, free) => {
    expect(canLeaveFreely(role, phase)).toBe(free)
  })

  it.each([
    ['sender', 'uploading', 'common:confirm.leaveUpload'],
    ['sender', 'waiting', 'common:confirm.leaveUpload'],
    ['sender', 'paused', 'common:confirm.leaveShareSession'],
    ['receiver', 'uploading', 'common:confirm.leaveReceiveSession']
  ] as const)('as %s with the link %s says %s', (role, phase, message) => {
    expect(getLeaveCopy(t, role, phase).message).toBe(message)
  })
})
