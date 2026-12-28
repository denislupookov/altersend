import { describe, expect, it } from 'vitest'
import { PROTOCOL_VERSION } from './control-channel'
import { isValidControlMessage } from './control-validation'
import { createDownloadCompleteMessage, createDownloadFailedMessage } from './download-events'

const event = {
  transferId: 't1',
  fileId: 'f1',
  fileName: 'cv.pdf',
  sourcePath: '/cv.pdf',
  targetPath: '/Users/anna/Downloads/cv.pdf',
  totalBytes: 5,
  message: 'ENOSPC: no space left on device, open "/Users/anna/Downloads/cv.pdf"'
}

describe('messages to the sender', () => {
  for (const create of [createDownloadCompleteMessage, createDownloadFailedMessage]) {
    it(`${create(event).type} does not name the receiver's folders`, () => {
      const message = create(event)
      expect(JSON.stringify(message)).not.toContain('anna')
      expect(isValidControlMessage({ ...message, protocolVersion: PROTOCOL_VERSION })).toBe(true)
    })
  }
})
