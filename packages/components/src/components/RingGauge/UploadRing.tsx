import { useTheme } from '../../theme'
import { withAlpha } from '../../theme/withAlpha'
import { RingGauge } from './RingGauge'

export interface UploadRingProps {
  percent: number
  size?: number
}

const STROKE_SHARE = 0.109
const SHORTEST = 0.08

export function UploadRing({ percent, size = 22 }: UploadRingProps) {
  const { theme } = useTheme()
  const color = theme.colors.colorInfo

  return (
    <RingGauge
      size={size}
      stroke={size * STROKE_SHARE}
      share={Math.max(SHORTEST, percent / 100)}
      color={color}
      track={withAlpha(color, 0.22)}
      spinning
    />
  )
}
