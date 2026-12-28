import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@altersend/components'
import { Text } from '../ThemedText'

interface SheetCardProps {
  heading?: string
  padded?: boolean
  children: ReactNode
}

export function SheetCard({ heading, padded = false, children }: SheetCardProps) {
  const { theme } = useTheme()
  const c = theme.colors

  return (
    <View>
      {heading ? (
        <Text style={[styles.heading, { color: c.colorTextMuted }]}>{heading}</Text>
      ) : null}
      <View
        style={[styles.card, padded && styles.padded, { backgroundColor: c.colorBackgroundSubtle }]}
      >
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { paddingTop: 28, paddingBottom: 8, fontSize: 13, fontWeight: '500', lineHeight: 20 },
  card: { overflow: 'hidden', borderRadius: 18 },
  padded: { padding: 16 }
})
