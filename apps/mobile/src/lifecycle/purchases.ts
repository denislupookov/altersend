import { Platform } from 'react-native'
import * as Crypto from 'expo-crypto'
import Purchases, {
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage
} from 'react-native-purchases'
import type {
  BillingPlan,
  PlanChoice,
  PlanOffer,
  PlanTier,
  PurchaseAdapter,
  PurchaseOutcome
} from '@altersend/domain'

const PLANS: BillingPlan[] = ['monthly', 'yearly']
const TIERS: PlanTier[] = ['pro', 'max']

const apiKey =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY

export const purchasesReady = Boolean(apiKey)

let configured = false
let onEntitlementChange: (() => void) | null = null

export function watchEntitlement(listener: () => void): void {
  onEntitlementChange = listener
}

function ensureConfigured(): boolean {
  if (!apiKey) return false
  if (configured) return true

  try {
    Purchases.configure({ apiKey })
    Purchases.addCustomerInfoUpdateListener((_info: CustomerInfo) => onEntitlementChange?.())
    configured = true
  } catch (err) {
    console.warn('[purchases] could not configure RevenueCat', err)
    return false
  }

  return true
}

function errorCode(err: unknown): string | null {
  if (!err || typeof err !== 'object' || !('code' in err)) return null
  return String((err as { code: unknown }).code)
}

function isUserCancelled(err: unknown): boolean {
  if (Boolean(err && typeof err === 'object' && 'userCancelled' in err && err.userCancelled)) {
    return true
  }
  return errorCode(err) === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
}

function owns(customerInfo: CustomerInfo, tier: PlanTier): boolean {
  return Boolean(customerInfo.entitlements.active[tier])
}

function findPackage(offering: PurchasesOffering, { tier, plan }: PlanChoice) {
  if (tier === 'pro') return plan === 'yearly' ? offering.annual : offering.monthly
  return offering.availablePackages.find(({ identifier }) => identifier === `${tier}_${plan}`)
}

async function packageFor(choice: PlanChoice): Promise<PurchasesPackage> {
  const offering = (await Purchases.getOfferings()).current
  const selected = offering && findPackage(offering, choice)

  if (!selected) {
    const { tier, plan } = choice
    throw new Error(`[purchases] no ${tier} ${plan} package in the current RevenueCat offering`)
  }

  return selected
}

async function replacedProduct(current?: PlanTier) {
  if (Platform.OS !== 'android' || !current) return null

  const { entitlements } = await Purchases.getCustomerInfo()
  const oldProductIdentifier = entitlements.active[current]?.productIdentifier
  if (!oldProductIdentifier) throw new Error(`[purchases] no active ${current} product to replace`)

  return { oldProductIdentifier }
}

export const purchaseAdapter: PurchaseAdapter = {
  async available() {
    if (!ensureConfigured()) return false

    try {
      if (!(await Purchases.canMakePayments())) return false
      return (await Purchases.getOfferings()).current !== null
    } catch (err) {
      console.warn('[purchases] store unavailable', err)
      return false
    }
  },

  async offers() {
    if (!ensureConfigured()) return []

    const offering = (await Purchases.getOfferings()).current
    if (!offering) return []

    const choices = TIERS.flatMap((tier) => PLANS.map((plan) => ({ tier, plan })))
    return choices.flatMap((choice): PlanOffer[] => {
      const found = findPackage(offering, choice)
      return found ? [{ ...choice, price: found.product.priceString }] : []
    })
  },

  async managementUrl() {
    if (!ensureConfigured()) return null
    const info = await Purchases.getCustomerInfo()
    return info.managementURL ?? null
  },

  async identify(code) {
    if (!ensureConfigured()) return

    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, code)
    await Purchases.logIn(hash)
  },

  async buy(choice, current): Promise<PurchaseOutcome> {
    if (!ensureConfigured()) return 'cancelled'

    const selected = await packageFor(choice)
    const replaced = await replacedProduct(current)

    try {
      const { customerInfo } = await Purchases.purchasePackage(selected, null, replaced)
      return owns(customerInfo, choice.tier) ? 'bought' : 'pending'
    } catch (err) {
      if (isUserCancelled(err)) return 'cancelled'

      const code = errorCode(err)
      if (code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) return 'owned'
      if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending'

      throw err
    }
  },

  async restore() {
    if (!ensureConfigured()) return false

    return owns(await Purchases.restorePurchases(), 'pro')
  }
}
