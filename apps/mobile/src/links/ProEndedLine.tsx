import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Button, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'

export function ProEndedLine() {
  const { t } = useTranslation(['send', 'settings'])
  const { theme } = useTheme()
  const router = useRouter()

  return (
    <View style={styles.line}>
      <Text style={[styles.text, { color: theme.colors.colorTextSecondary }]}>
        {t('send:links.proEnded')}
      </Text>
      <Button size='sm' variant='secondary' onClick={() => router.push('/account')}>
        {t('settings:account.renew')}
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingBottom: 12 },
  text: { flex: 1, fontSize: 14, lineHeight: 20 }
})
