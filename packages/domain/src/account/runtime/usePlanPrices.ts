import { useEffect, useState } from 'react'
import { pricesFrom, toPlanTier, type PlanOffer, type TierPrices } from '../core'
import type { PurchaseAdapter } from '../ports'
import type { AccountClient } from '../transport'

const lastLoaded = new WeakMap<AccountClient, TierPrices>()

export function usePlanPrices(
  client: AccountClient,
  purchases?: PurchaseAdapter,
  storeRequested = true
): TierPrices {
  const [prices, setPrices] = useState<TierPrices>(() => lastLoaded.get(client) ?? {})

  useEffect(() => {
    if (purchases && !storeRequested) return

    let cancelled = false

    const load = async (): Promise<PlanOffer[]> => {
      if (purchases) return purchases.offers()

      const listed = await client.prices()
      return listed.map(({ tier, plan, formatted }) => ({
        tier: toPlanTier(tier),
        plan,
        price: formatted
      }))
    }

    load()
      .then((offers) => {
        const loaded = pricesFrom(offers)
        lastLoaded.set(client, loaded)
        if (!cancelled) setPrices(loaded)
      })
      .catch((err) => console.warn('[account] loading prices failed', err))

    return () => {
      cancelled = true
    }
  }, [client, purchases, storeRequested])

  return prices
}
