import { html } from 'react-strict-dom'
import { styles } from './styles'

export interface PeerInitialsProps {
  name: string
}

export function PeerInitials({ name }: PeerInitialsProps) {
  return <html.p style={styles.initials}>{name.slice(0, 2).toUpperCase()}</html.p>
}
