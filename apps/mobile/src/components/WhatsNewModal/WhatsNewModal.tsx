import { Modal } from 'react-native'
import type { ReleaseNote } from '@altersend/domain'
import { WhatsNewSheet } from './WhatsNewSheet'

interface WhatsNewModalProps {
  release: ReleaseNote | null
  open: boolean
  onClose: () => void
}

export function WhatsNewModal({ release, open, onClose }: WhatsNewModalProps) {
  return (
    <Modal
      visible={open && release !== null}
      animationType='slide'
      presentationStyle='pageSheet'
      onRequestClose={onClose}
    >
      {release ? <WhatsNewSheet release={release} onClose={onClose} /> : null}
    </Modal>
  )
}
