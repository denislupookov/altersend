import { formatFileSize } from '../format'

const MOSTLY_USED = 0.8
const ALMOST_FULL = 0.9
const MB = 1024 ** 2
const GB = 1024 ** 3

export type Room = 'fits' | 'full' | 'tooBig'

export interface SpaceUse {
  used: number
  limit: number
}

export interface LinkSpace extends SpaceUse {
  left: number
  share: number
  isMostlyUsed: boolean
  isAlmostFull: boolean
  isFull: boolean
  isOver: boolean
}

export function formatSpace(bytes: number): string {
  if (bytes === 0) return '0 GB'
  return formatFileSize(bytes).replace(/\.0 (?=[GM]B$)/, ' ')
}

export function formatFreeSpace(bytes: number): string {
  if (bytes < MB) return formatSpace(bytes)
  const unit = bytes < GB ? MB : GB
  return formatSpace((Math.floor((bytes * 10) / unit) / 10) * unit)
}

export function getLinkSpace({ used, limit }: SpaceUse): LinkSpace {
  const left = Math.max(0, limit - used)
  return {
    used,
    limit,
    left,
    share: limit === 0 ? 0 : Math.min(1, used / limit),
    isMostlyUsed: used >= limit * MOSTLY_USED,
    isAlmostFull: used >= limit * ALMOST_FULL,
    isFull: left === 0,
    isOver: used > limit
  }
}

export function getRoom(size: number, space: SpaceUse | null): Room {
  if (!space) return 'fits'
  if (size > space.limit) return 'tooBig'
  return size > getLinkSpace(space).left ? 'full' : 'fits'
}
