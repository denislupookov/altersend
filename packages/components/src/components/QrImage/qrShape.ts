import QRCode from 'qrcode'

interface QrCorner {
  x: number
  y: number
}

export interface QrShape {
  viewBox: string
  dots: string
  corners: QrCorner[]
}

const QUIET = 2
const FINDER = 7

function isFinder(row: number, col: number, count: number): boolean {
  const nearTop = row < FINDER
  const nearLeft = col < FINDER
  const nearBottom = row >= count - FINDER
  const nearRight = col >= count - FINDER
  return (nearTop && nearLeft) || (nearTop && nearRight) || (nearBottom && nearLeft)
}

function dotPath(col: number, row: number): string {
  return `M${col + 0.04} ${row + 0.5}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0`
}

export function getQrShape(value: string): QrShape {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' })
  const count = modules.size
  const dots: string[] = []
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (modules.get(row, col) && !isFinder(row, col, count)) dots.push(dotPath(col, row))
    }
  }
  const side = count + QUIET * 2
  return {
    viewBox: `${-QUIET} ${-QUIET} ${side} ${side}`,
    dots: dots.join(''),
    corners: [
      { x: 0, y: 0 },
      { x: count - FINDER, y: 0 },
      { x: 0, y: count - FINDER }
    ]
  }
}
