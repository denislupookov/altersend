import { StyleSheet, View } from 'react-native'
import { formatFileSize } from '@altersend/domain'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { SheetCard } from '@/src/components'
import { Text } from '@/src/components/ThemedText'

interface PlanSize {
  name: string
  space: string
}

interface SizeRowsProps {
  size: number
  plans: PlanSize[]
}

export function SizeRows({ size, plans }: SizeRowsProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const c = theme.colors
  const rows = [
    { name: t('send:keepOnline.theseFiles'), value: formatFileSize(size) },
    ...plans.map(({ name, space }) => ({ name, value: t('send:keepOnline.upTo', { size: space }) }))
  ]

  return (
    <SheetCard>
      {rows.map(({ name, value }, index) => (
        <View
          key={name}
          style={[
            styles.row,
            index > 0 && { borderTopWidth: 1, borderTopColor: c.colorBorderPrimary }
          ]}
        >
          <Text style={[styles.text, { color: c.colorTextPrimary }]}>{name}</Text>
          <Text style={[styles.text, { color: c.colorTextSecondary }]}>{value}</Text>
        </View>
      ))}
    </SheetCard>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 16
  },
  text: { fontSize: 16, fontVariant: ['tabular-nums'], lineHeight: 21 }
})
