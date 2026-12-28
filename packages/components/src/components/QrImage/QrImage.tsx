import { useMemo } from 'react'
import { qrColors } from '../../theme/qrColors'
import { getQrShape } from './qrShape'
import type { QrImageProps } from './types'

export function QrImage({ value, size, label }: QrImageProps) {
  const { viewBox, dots, corners } = useMemo(() => getQrShape(value), [value])
  const { module: ink, background } = qrColors

  return (
    <svg
      role='img'
      aria-label={label}
      width={size}
      height={size}
      viewBox={viewBox}
      style={{ display: 'block', background }}
    >
      <path d={dots} fill={ink} />
      {corners.map(({ x, y }) => (
        <g key={`${x}:${y}`} fill='none' stroke={ink}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.9} strokeWidth={1} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={1} fill={ink} stroke='none' />
        </g>
      ))}
    </svg>
  )
}
