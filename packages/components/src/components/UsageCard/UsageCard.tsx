import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { useTheme } from '../../theme'
import { RingGauge } from '../RingGauge'
import { styles } from './styles'

export interface UsageCardProps {
  layout: 'row' | 'column'
  used: string
  whole: string
  share: number
  tight?: boolean
  note?: string | null
  children: ReactNode
}

const SHORTEST = 0.02
const RING = { row: { size: 120, stroke: 6 }, column: { size: 156, stroke: 8 } } as const

export function UsageCard({
  layout,
  used,
  whole,
  share,
  tight = false,
  note,
  children
}: UsageCardProps) {
  const { theme } = useTheme()
  const { colorInfo, colorSurfacePrimary, colorWarning } = theme.colors
  const isColumn = layout === 'column'

  return (
    <html.div style={styles.wrap}>
      <html.div style={[styles.card, !isColumn && styles.cardRow]}>
        <html.div style={[styles.ring, isColumn && styles.ringColumn]}>
          <RingGauge
            {...RING[layout]}
            share={share > 0 ? Math.max(SHORTEST, share) : 0}
            color={tight ? colorWarning : colorInfo}
            track={colorSurfacePrimary}
          >
            <html.p style={[styles.used, isColumn && styles.usedColumn]}>{used}</html.p>
            <html.p style={[styles.whole, isColumn && styles.wholeColumn]}>{whole}</html.p>
          </RingGauge>
        </html.div>
        <html.div style={[styles.rows, isColumn && styles.rowsColumn]}>{children}</html.div>
      </html.div>
      {note ? <html.p style={styles.note}>{note}</html.p> : null}
    </html.div>
  )
}
