import { StyleSheet, View } from 'react-native'
import { useTheme } from '@altersend/components'
import type { ReleaseHighlight } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { Text } from '../ThemedText'

interface HighlightListProps {
  highlights: ReleaseHighlight[]
}

export function HighlightList({ highlights }: HighlightListProps) {
  const { t } = useTranslation(['common'])
  const { theme } = useTheme()
  const c = theme.colors

  return (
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
  )
}

const styles = StyleSheet.create({
  highlights: { gap: 20 },
  highlight: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  marker: { width: 14, height: 1, marginTop: 9 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '600', lineHeight: 19 },
  description: { fontSize: 14, lineHeight: 18, marginTop: 2 }
})
