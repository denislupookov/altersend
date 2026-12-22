import b4a from 'b4a'
import crypto from 'hypercore-crypto'

const PUSH_TOPIC_CONTEXT = b4a.from('altersend-push-topic-v1')
const PUSH_KEY_CONTEXT = b4a.from('altersend-push-key-v1')

export function derivePushTopic(
  rendezvousTopicHex: string,
  recipientPubkeyHex: string
): Uint8Array {
  return crypto.hash([
    PUSH_TOPIC_CONTEXT,
    b4a.from(rendezvousTopicHex, 'hex'),
    b4a.from(recipientPubkeyHex.toLowerCase(), 'hex')
  ])
}

export function derivePushKey(rendezvousTopicHex: string, recipientPubkeyHex: string): Uint8Array {
  return crypto.hash([
    PUSH_KEY_CONTEXT,
    b4a.from(rendezvousTopicHex, 'hex'),
    b4a.from(recipientPubkeyHex.toLowerCase(), 'hex')
  ])
}
