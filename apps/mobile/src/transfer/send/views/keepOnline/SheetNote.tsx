import { StyleSheet } from 'react-native'
import { useTheme } from '@altersend/components'
import { Text } from '@/src/components/ThemedText'

export function SheetNote({ children }: { children: string }) {
  const { theme } = useTheme()

  return <Text style={[styles.note, { color: theme.colors.colorTextSecondary }]}>{children}</Text>
}

const styles = StyleSheet.create({
  note: { fontSize: 15, lineHeight: 21 }
})
