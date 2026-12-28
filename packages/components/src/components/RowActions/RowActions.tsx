import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { styles } from './styles'

export interface RowActionsProps {
  children: ReactNode
}

export function RowActions({ children }: RowActionsProps) {
  return <html.div style={styles.actions}>{children}</html.div>
}
