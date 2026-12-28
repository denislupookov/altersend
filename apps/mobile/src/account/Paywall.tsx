import { useEffect } from 'react'
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Button, ExternalLink, fontWeight, useTheme } from '@altersend/components'
import { CheckIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import {
  paywallText,
  planBenefits,
  planRows,
  privacyPolicyUrl,
  termsOfServiceUrl,
  upgradeNote,
  usePlanSpace
} from '@altersend/domain'
import { Layout } from '@/src/components'
import { Text } from '@/src/components/ThemedText'
import { purchasesReady } from '@/src/lifecycle/purchases'
import { successTap } from '@/src/haptics'
import PrivateSharingSvg from '../../../../assets/private-sharing.svg'
import { DismissRow } from './DismissRow'
import { openExternalUrl } from './openExternalUrl'
import { PlanOption } from './PlanOption'
import { TierSwitch } from './TierSwitch'
import type { AccountPhaseProps } from './types'

const ILLUSTRATION_HEIGHT = 132
const SHORT_SCREEN_HEIGHT = 700

const RENEWAL_KEY =
  Platform.OS === 'ios' ? 'settings:account.renewalIos' : 'settings:account.renewalAndroid'

export function Paywall({ model, errorText, onDismiss }: AccountPhaseProps) {
  const { t, i18n } = useTranslation(['settings', 'common', 'send'])
  const restore = model.store?.restore
  const { theme } = useTheme()
  const c = theme.colors
  const isShort = useWindowDimensions().height < SHORT_SCREEN_HEIGHT
  const { prepareStore } = model
  const isMember = model.currentTier !== null
  const hasSwitch = !isMember && Boolean(model.offers.max)
  const text = paywallText(t, model.tier, isMember)
  const benefits = planBenefits(t, model.tier, usePlanSpace())
  const language = i18n.resolvedLanguage ?? i18n.language
  const planNote = model.canUpgrade ? upgradeNote(model.subscription, t, language) : null
  const note = model.storeUnavailable ? t('settings:account.storeUnavailable') : planNote
  const isBlocked = isMember && !model.canUpgradeNow
  const rows = planRows(t, model.prices).filter(
    ({ plan }) => !model.isYearlyOnly || plan === model.plan
  )

  useEffect(() => prepareStore(), [prepareStore])

  const footer = (
    <View style={styles.footer}>
      {errorText && !isBlocked ? (
        <Text style={[styles.error, { color: c.colorDanger }]}>{errorText}</Text>
      ) : null}

      <Button
        size='lg'
        width='full'
        loading={model.busy}
        disabled={!purchasesReady || model.storeUnavailable || isBlocked}
        onClick={model.startUpgrade}
      >
        {text.button}
      </Button>

      {note ? <Text style={[styles.note, { color: c.colorTextSecondary }]}>{note}</Text> : null}

      <View style={styles.links}>
        {isMember ? null : (
          <ExternalLink onPress={model.busy ? undefined : model.showEntry}>
            {t('settings:account.haveCodeLink')}
          </ExternalLink>
        )}
        {model.store ? (
          <ExternalLink onPress={() => restore?.().then((ok) => ok && successTap())}>
            {t('settings:account.restore')}
          </ExternalLink>
        ) : null}
        <ExternalLink onPress={() => openExternalUrl(termsOfServiceUrl)}>
          {t('settings:rows.terms')}
        </ExternalLink>
        <ExternalLink onPress={() => openExternalUrl(privacyPolicyUrl)}>
          {t('settings:rows.privacyPolicy')}
        </ExternalLink>
      </View>

      <Text style={[styles.finePrint, { color: c.colorTextFaint }]}>{t(RENEWAL_KEY)}</Text>
    </View>
  )

  return (
    <Layout compactTop footer={footer}>
      <DismissRow onDismiss={onDismiss} />

      {isShort ? null : (
        <View pointerEvents='none' style={[styles.hero, hasSwitch && styles.heroRaised]}>
          <PrivateSharingSvg height={ILLUSTRATION_HEIGHT} />
        </View>
      )}

      <Text style={[styles.title, isShort && styles.titleRaised, { color: c.colorTextPrimary }]}>
        {text.title}
      </Text>
      <Text style={[styles.lead, { color: c.colorTextSecondary }]}>{text.lead}</Text>

      {hasSwitch ? <TierSwitch model={model} /> : null}

      <View style={[styles.benefits, hasSwitch && styles.benefitsSteady]}>
        {benefits.map((benefit) => (
          <View key={benefit} style={styles.benefit}>
            <View style={[styles.check, { backgroundColor: c.colorInfoSubtle }]}>
              <CheckIcon size={14} color={c.colorInfo} />
            </View>
            <Text style={[styles.benefitLabel, { color: c.colorTextPrimary }]}>{benefit}</Text>
          </View>
        ))}
      </View>

      <View style={styles.plans}>
        {rows.map((row) => (
          <PlanOption
            key={row.plan}
            row={row}
            selected={row.plan === model.plan}
            onPress={() => model.choosePlan(row.plan)}
          />
        ))}
      </View>
    </Layout>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 4 },
  heroRaised: { marginTop: -32 },
  title: {
    marginTop: 14,
    fontSize: 30,
    fontWeight: fontWeight.fontWeightTitle,
    letterSpacing: -0.8,
    lineHeight: 35,
    textAlign: 'center'
  },
  titleRaised: { marginTop: -32 },
  lead: { marginTop: 8, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  benefits: { marginTop: 18, gap: 12, paddingHorizontal: 6 },
  benefitsSteady: { minHeight: 168 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  benefitLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  plans: { flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 8 },
  footer: { gap: 12, paddingTop: 12 },
  note: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  finePrint: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  error: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 6
  }
})
