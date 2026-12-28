import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { getRingArc } from './ringArc'
import { RING_TURN_MS, type RingGaugeProps } from './types'

export function RingGauge({
  size,
  stroke,
  share,
  color,
  track,
  spinning = false,
  children
}: RingGaugeProps) {
  const rotation = useRef(new Animated.Value(0)).current
  const { center, radius, length, offset } = getRingArc(size, stroke, share)
  const circle = { cx: center, cy: center, r: radius, strokeWidth: stroke, fill: 'none' }

  useEffect(() => {
    if (!spinning) return
    const turning = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: RING_TURN_MS,
        easing: Easing.linear,
        useNativeDriver: true
      })
    )
    turning.start()
    return () => {
      turning.stop()
      rotation.setValue(0)
    }
  }, [rotation, spinning])

  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '270deg'] })

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Svg width={size} height={size}>
          <Circle {...circle} stroke={track} />
          {share > 0 ? (
            <Circle
              {...circle}
              stroke={color}
              strokeLinecap='round'
              strokeDasharray={length}
              strokeDashoffset={offset}
            />
          ) : null}
        </Svg>
      </Animated.View>
      {children ? <View style={[StyleSheet.absoluteFill, styles.content]}>{children}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center'
  }
})
