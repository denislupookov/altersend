import type { ComponentType } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { fontWeight, useTheme } from '@altersend/components'
import type { ReleaseFeature, ReleaseFeatureKey } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { HeroBackdrop } from '../HeroBackdrop'
import { Text } from '../ThemedText'
import { KeepOnlinePicture } from './KeepOnlinePicture'

interface FeatureNewsProps {
  feature: ReleaseFeature
  isPro: boolean
  topInset: number
}

const PICTURES: Record<ReleaseFeatureKey, ComponentType> = {
  keepOnline: KeepOnlinePicture
}

export function FeatureNews({ feature, isPro, topInset }: FeatureNewsProps) {
  const { t } = useTranslation(['common'])
  const { theme } = useTheme()
  const c = theme.colors
  const Picture = PICTURES[feature.key]

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      alwaysBounceVertical={false}
    >
      <View style={[styles.copy, { paddingTop: topInset + 76 }]}>
        <Text style={[styles.title, { color: c.colorTextPrimary }]}>{t(feature.titleKey)}</Text>
        <Text style={[styles.description, { color: c.colorTextSecondary }]}>
          {t(isPro ? feature.descriptionKey : feature.freeDescriptionKey)}
        </Text>
      </View>

      <View
        accessibilityElementsHidden
        importantForAccessibility='no-hide-descendants'
        pointerEvents='none'
        style={[styles.picture, { borderColor: c.colorBorderPrimary }]}
      >
        <View style={styles.backdrop}>
          <HeroBackdrop />
        </View>
        <Picture />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  copy: { paddingHorizontal: 20, paddingBottom: 26 },
  title: {
    fontSize: 27,
    fontWeight: fontWeight.fontWeightTitle,
    letterSpacing: -0.8,
    lineHeight: 33
  },
  description: { marginTop: 16, fontSize: 16, lineHeight: 22 },
  picture: {
    flexGrow: 1,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 36,
    paddingVertical: 24,
    borderTopWidth: 1,
    borderBottomWidth: 1
  },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0 }
})
