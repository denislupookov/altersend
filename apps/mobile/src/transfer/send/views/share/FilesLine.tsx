import { Pressable, StyleSheet } from 'react-native'
import {
  formatFileSize,
  linkLabel,
  summarizeLink,
  useTransferStore,
  type ShareViewModel
} from '@altersend/domain'
import { useTheme } from '@altersend/components'
import { ChevronRightIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'

interface FilesLineProps {
  vm: ShareViewModel
  onPress: () => void
}

export function FilesLine({ vm, onPress }: FilesLineProps) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()
  const c = theme.colors
  const label = linkLabel(summarizeLink(useTransferStore((state) => state.selectedFiles)), t)

  return (
    <Pressable
      accessibilityRole='button'
      accessibilityHint={t('send:share.showFiles')}
      onPress={onPress}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <Text numberOfLines={1} style={[styles.label, { color: c.colorTextSecondary }]}>
        {vm.totalSize > 0 ? `${label}, ${formatFileSize(vm.totalSize)}` : label}
      </Text>
      <ChevronRightIcon size={15} color={c.colorTextMuted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    maxWidth: '100%',
    paddingVertical: 6
  },
  pressed: { opacity: 0.5 },
  label: { flexShrink: 1, fontSize: 15, lineHeight: 22 }
})
