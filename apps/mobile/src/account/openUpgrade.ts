import { router } from 'expo-router'

const UPGRADE = 'upgrade'

let afterUpgrade: (() => void) | null = null

export function openUpgrade(onUpgraded?: () => void): void {
  afterUpgrade = onUpgraded ?? null
  router.push({ pathname: '/account', params: { goal: UPGRADE } })
}

export function finishUpgrade(): void {
  const next = afterUpgrade
  afterUpgrade = null
  next?.()
}

export function isUpgradeEntry(params: { goal?: string | string[] }): boolean {
  return params.goal === UPGRADE
}
