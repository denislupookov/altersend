import { css, html } from 'react-strict-dom'
import { getRingArc } from './ringArc'
import type { RingGaugeProps } from './types'

const turn = css.keyframes({
  from: { transform: 'rotate(-90deg)' },
  to: { transform: 'rotate(270deg)' }
})

const styles = css.create({
  wrap: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0
  },
  ring: {
    display: 'flex',
    transform: 'rotate(-90deg)'
  },
  spinning: {
    animationName: { default: turn, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '1600ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite'
  },
  content: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center'
  }
})

const ARC_MOTION = { transition: 'stroke-dashoffset 450ms cubic-bezier(0.3, 0.6, 0.4, 1)' }

export function RingGauge({
  size,
  stroke,
  share,
  color,
  track,
  spinning = false,
  children
}: RingGaugeProps) {
  const { center, radius, length, offset } = getRingArc(size, stroke, share)
  const circle = { cx: center, cy: center, r: radius, strokeWidth: stroke }

  return (
    <html.div style={[styles.wrap, { width: size, height: size } as never]}>
      <html.div style={[styles.ring, spinning && styles.spinning]}>
        <svg width={size} height={size} fill='none' aria-hidden>
          <circle {...circle} stroke={track} />
          {share > 0 ? (
            <circle
              {...circle}
              stroke={color}
              strokeLinecap='round'
              strokeDasharray={length}
              strokeDashoffset={offset}
              style={ARC_MOTION}
            />
          ) : null}
        </svg>
      </html.div>
      {children ? <html.div style={styles.content}>{children}</html.div> : null}
    </html.div>
  )
}
