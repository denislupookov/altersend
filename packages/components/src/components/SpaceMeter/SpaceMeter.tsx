import { html } from 'react-strict-dom'
import { splitAround } from './splitAround'
import { styles } from './styles'

export interface SpaceMeterProps {
  label: string
  amount: string
  usedShare: number
  addedShare?: number
  tight?: boolean
  note?: string
}

const SHORTEST = 0.012

function toPercent(share: number): number {
  if (share <= 0) return 0
  return Math.min(1, Math.max(SHORTEST, share)) * 100
}

export function SpaceMeter({
  label,
  amount,
  usedShare,
  addedShare = 0,
  tight = false,
  note
}: SpaceMeterProps) {
  const [before, number, after] = splitAround(label, amount)

  return (
    <html.div style={styles.wrap}>
      <html.p style={styles.label}>
        {before}
        <html.span style={styles.number}>{number}</html.span>
        {after}
      </html.p>
      <html.div style={styles.track}>
        <html.div
          style={[
            styles.part,
            styles.width(toPercent(usedShare)),
            addedShare > 0 && styles.before,
            tight && styles.tight
          ]}
        />
        {addedShare > 0 ? (
          <html.div
            style={[styles.part, styles.width(toPercent(addedShare)), tight && styles.tight]}
          />
        ) : null}
      </html.div>
      {note ? <html.p style={styles.note}>{note}</html.p> : null}
    </html.div>
  )
}
