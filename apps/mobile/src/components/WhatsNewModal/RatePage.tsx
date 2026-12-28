import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native'
import { fontWeight, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { LaurelStars } from '../LaurelStars'
import { Text } from '../ThemedText'

const LAUREL_MAX_WIDTH = 280

export function RatePage() {
  const { t } = useTranslation(['common'])
  const { theme } = useTheme()
  const c = theme.colors
  const { width } = useWindowDimensions()

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <LaurelStars width={Math.min(LAUREL_MAX_WIDTH, width - 40)} color={c.colorTextPrimary} />
      <Text style={[styles.title, { color: c.colorTextPrimary }]}>
        {t('common:whatsNew.rate.title')}
      </Text>
      <Text style={[styles.lead, { color: c.colorTextMuted }]}>
        {t('common:whatsNew.rate.body')}
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24
  },
  title: {
    fontSize: 25,
    fontWeight: fontWeight.fontWeightTitle,
    lineHeight: 31,
    marginTop: 20,
    textAlign: 'center'
  },
  lead: { fontSize: 14, lineHeight: 20, marginTop: 8, maxWidth: 320, textAlign: 'center' }
})
