import { StyleSheet, View } from 'react-native'
import type { ShareViewModel } from '@altersend/domain'
import { UploadRing, fontWeight, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'
import { FilesLine } from './FilesLine'

const ARC = 30

interface ShareHeadingProps {
  vm: ShareViewModel
  title: string
  onShowFiles: () => void
}

export function ShareHeading({ vm, title, onShowFiles }: ShareHeadingProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()

  return (
    <View>
      <View style={styles.titleRow}>
        <Text
          accessibilityRole='header'
          numberOfLines={1}
          style={[styles.title, { color: theme.colors.colorTextPrimary }]}
        >
          {title}
        </Text>
        {vm.phase === 'waiting' ? (
          <View accessible accessibilityLabel={t('send:share.waiting')}>
            <UploadRing percent={ARC} size={20} />
          </View>
        ) : null}
      </View>
      <FilesLine vm={vm} onPress={onShowFiles} />
    </View>
  )
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flexShrink: 1,
    fontSize: 30,
    fontWeight: fontWeight.fontWeightTitle,
    letterSpacing: -0.5,
    lineHeight: 36
  }
})
