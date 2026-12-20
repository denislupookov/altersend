import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { styles } from './styles'

export interface RowGroupProps {
  title?: string
  action?: ReactNode
  children: ReactNode
}

export function RowGroup({ title, action, children }: RowGroupProps) {
  return (
    <html.div style={styles.section}>
      {title && (
        <html.div style={styles.header}>
          <html.p style={styles.heading}>{title}</html.p>
          {action}
        </html.div>
      )}
      <html.div style={styles.card}>{children}</html.div>
    </html.div>
  )
}
