import Constants from 'expo-constants'
import { ScrollView, StyleSheet, View } from 'react-native'
import { fontWeight, useTheme } from '@altersend/components'
import { highlightsForPlatform, type ReleaseNote } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { Text } from '../ThemedText'
import UpdateSvg from '../../../../../assets/update.svg'

interface ReleaseHighlightsProps {
  release: ReleaseNote
  topInset: number
}

export function ReleaseHighlights({ release, topInset }: ReleaseHighlightsProps) {
  const { t } = useTranslation(['common'])
  const { theme } = useTheme()
  const c = theme.colors
  const version = Constants.expoConfig?.version ?? ''
  const highlights = highlightsForPlatform(release, 'mobile')

  return (
    <>
      <View
        style={[
          styles.hero,
          {
            backgroundColor: c.colorBackgroundDeep,
            borderBottomColor: c.colorBorderStrong,
            paddingTop: topInset + 24
          }
        ]}
      >
        <UpdateSvg width={252} height={218} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.heading, { color: c.colorTextPrimary }]}>
          {t('common:whatsNew.heading', { version })}
        </Text>
        <Text style={[styles.subtitle, { color: c.colorTextMuted }]}>
          {t('common:whatsNew.subtitle', { count: highlights.length })}
        </Text>

        <View style={styles.highlights}>
          {highlights.map((highlight) => (
            <View key={highlight.key} style={styles.highlight}>
              <View style={[styles.marker, { backgroundColor: c.colorTextFaint }]} />
              <View style={styles.copy}>
                <Text style={[styles.title, { color: c.colorTextPrimary }]}>
                  {t(highlight.titleKey)}
                </Text>
                <Text style={[styles.description, { color: c.colorTextMuted }]}>
                  {t(highlight.descriptionKey)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', borderBottomWidth: 1 },
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24 },
  heading: { fontSize: 25, fontWeight: fontWeight.fontWeightTitle, lineHeight: 31 },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  highlights: { marginTop: 26, gap: 20 },
  highlight: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  marker: { width: 14, height: 1, marginTop: 9 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '600', lineHeight: 19 },
  description: { fontSize: 14, lineHeight: 18, marginTop: 2 }
})
