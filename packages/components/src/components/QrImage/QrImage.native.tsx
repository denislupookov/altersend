import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, { G, Path, Rect } from 'react-native-svg'
import { qrColors } from '../../theme/qrColors'
import { getQrShape } from './qrShape'
import type { QrImageProps } from './types'

export function QrImage({ value, size, label }: QrImageProps) {
  const { viewBox, dots, corners } = useMemo(() => getQrShape(value), [value])
  const { module: ink, background } = qrColors

  return (
    <View style={{ width: size, height: size, backgroundColor: background }}>
      <Svg
        accessibilityLabel={label}
        accessibilityRole='image'
        width={size}
        height={size}
        viewBox={viewBox}
      >
        <Path d={dots} fill={ink} />
        {corners.map(({ x, y }) => (
          <G key={`${x}:${y}`} fill='none' stroke={ink}>
            <Rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.9} strokeWidth={1} />
            <Rect x={x + 2} y={y + 2} width={3} height={3} rx={1} fill={ink} stroke='none' />
          </G>
        ))}
      </Svg>
    </View>
  )
}
