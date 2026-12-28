import { StyleSheet, View } from 'react-native'
import { Spinner, useTheme } from '@altersend/components'

export function LinksLoading() {
  const { theme } = useTheme()

  return (
    <View style={styles.page}>
      <Spinner size={24} color={theme.colors.colorTextSecondary} />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 72 }
})
