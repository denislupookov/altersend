import { useEffect, useMemo } from 'react'
import type { TierSpace } from '../account/core'
import { loadPlanSpace } from './linkCommands'
import { formatSpace } from './linkSpace'
import { useLinksStore } from './linksStore'

export function usePlanSpace(): TierSpace {
  const planSpace = useLinksStore((s) => s.planSpace)

  useEffect(() => {
    loadPlanSpace().catch((error: unknown) => console.warn('usePlanSpace: space not loaded', error))
  }, [])

  return useMemo(() => {
    const sizes: TierSpace = {}
    if (planSpace?.pro) sizes.pro = formatSpace(planSpace.pro)
    if (planSpace?.max) sizes.max = formatSpace(planSpace.max)
    return sizes
  }, [planSpace])
}
