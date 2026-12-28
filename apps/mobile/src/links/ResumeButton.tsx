import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'

export function ResumeButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()

  return (
    <Pressable
      accessibilityRole='button'
      hitSlop={12}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Text style={[styles.label, { color: theme.colors.colorInfo }]}>
        {t('send:keepOnline.resume')}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '500', lineHeight: 20 },
  pressed: { opacity: 0.5 }
})
