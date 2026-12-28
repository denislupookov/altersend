import type { ReactNode } from 'react'

export interface RingGaugeProps {
  size: number
  stroke: number
  share: number
  color: string
  track: string
  spinning?: boolean
  children?: ReactNode
}

export const RING_TURN_MS = 1600
