import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { styles } from './styles'

export interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  size?: 'sm' | 'md'
  action?: ReactNode
}

export function EmptyState({ icon, title, description, size = 'sm', action }: EmptyStateProps) {
  return (
    <html.div style={styles.wrap}>
      {icon}
      <html.p style={[styles.title, size === 'md' && styles.titleMd]}>{title}</html.p>
      <html.p style={[styles.description, size === 'md' && styles.descriptionMd]}>
        {description}
      </html.p>
      {action}
    </html.div>
  )
}
