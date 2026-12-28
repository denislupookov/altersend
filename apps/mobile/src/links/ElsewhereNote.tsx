import { StyleSheet, View } from 'react-native'
import { useTheme } from '@altersend/components'
import { LaptopIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'

export function ElsewhereNote() {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const c = theme.colors

  return (
    <View style={styles.page}>
      <View style={[styles.icon, { backgroundColor: c.colorBackgroundSubtle }]}>
        <LaptopIcon size={28} color={c.colorTextSecondary} />
      </View>
      <Text style={[styles.note, { color: c.colorTextSecondary }]}>
        {t('send:links.otherDeviceHint')}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center'
  },
  note: { maxWidth: 260, paddingTop: 16, fontSize: 15, lineHeight: 21, textAlign: 'center' }
})
