export interface RingGaugeArc {
  center: number
  radius: number
  length: number
  offset: number
}

export function getRingArc(size: number, stroke: number, share: number): RingGaugeArc {
  const radius = (size - stroke) / 2
  const length = 2 * Math.PI * radius
  const shown = Math.min(1, Math.max(0, share))
  return { center: size / 2, radius, length, offset: length * (1 - shown) }
}
