import Constants from 'expo-constants'
import { ScrollView, StyleSheet, View } from 'react-native'
import { fontWeight, useTheme } from '@altersend/components'
import { highlightsForPlatform, type ReleaseNote } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { Text } from '../ThemedText'
import UpdateSvg from '../../../../../assets/update.svg'
import { HighlightList } from './HighlightList'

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
          {release.feature
            ? t('common:whatsNew.alsoNew')
            : t('common:whatsNew.heading', { version })}
        </Text>
        {release.feature ? null : (
          <Text style={[styles.subtitle, { color: c.colorTextMuted }]}>
            {t('common:whatsNew.subtitle', { count: highlights.length })}
          </Text>
        )}

        <View style={styles.highlights}>
          <HighlightList highlights={highlights} />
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
  highlights: { marginTop: 26 }
})
