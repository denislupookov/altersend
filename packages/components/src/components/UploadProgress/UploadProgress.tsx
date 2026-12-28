import { html } from 'react-strict-dom'
import { useTheme } from '../../theme'
import { withAlpha } from '../../theme/withAlpha'
import { RingGauge } from '../RingGauge'
import { styles } from './styles'

export interface UploadProgressProps {
  percent: number
  title: string
  note: string
}

const SIZE = 168
const STROKE = 8

export function UploadProgress({ percent, title, note }: UploadProgressProps) {
  const { theme } = useTheme()
  const color = theme.colors.colorInfo

  return (
    <html.div style={styles.wrap}>
      <RingGauge
        size={SIZE}
        stroke={STROKE}
        share={Math.max(1, percent) / 100}
        color={color}
        track={withAlpha(color, 0.16)}
      >
        <html.p style={styles.percent}>{percent}%</html.p>
      </RingGauge>
      <html.p style={styles.title}>{title}</html.p>
      <html.p style={styles.note}>{note}</html.p>
    </html.div>
  )
}
