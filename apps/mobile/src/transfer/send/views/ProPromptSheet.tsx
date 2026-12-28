import { StyleSheet, View } from 'react-native'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { BottomSheet, SheetActions } from '@/src/components'
import { Text } from '@/src/components/ThemedText'

interface ProPromptSheetProps {
  open: boolean
  title: string
  body: string
  onClose: () => void
  onGetPro: () => void
}

export function ProPromptSheet({ open, title, body, onClose, onGetPro }: ProPromptSheetProps) {
  const { t } = useTranslation(['settings'])
  const { theme } = useTheme()

  return (
    <BottomSheet open={open} onClose={onClose} title={title} sheetStyle={styles.sheet}>
      <View style={styles.content}>
        <Text style={[styles.body, { color: theme.colors.colorTextSecondary }]}>{body}</Text>
        <SheetActions
          primaryLabel={t('settings:account.getPro')}
          onPrimary={onGetPro}
          onClose={onClose}
        />
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  sheet: { paddingBottom: 4, gap: 20 },
  content: { paddingHorizontal: 16, gap: 14 },
  body: { fontSize: 15, lineHeight: 21 }
})
