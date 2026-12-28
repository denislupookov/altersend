import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSubscriptionStore } from '@altersend/domain'
import { Button, EmptyState, useTheme } from '@altersend/components'
import { CloudIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

const ICON_SIZE = 40

export function NoLinks() {
  const { t } = useTranslation(['send', 'settings'])
  const { theme } = useTheme()
  const router = useRouter()
  const isPro = useSubscriptionStore((state) => state.active)

  return (
    <View style={styles.page}>
      <EmptyState
        size='md'
        icon={<CloudIcon size={ICON_SIZE} color={theme.colors.colorTextMuted} />}
        title={isPro ? t('send:links.emptyTitle') : t('send:links.freeTitle')}
        description={isPro ? t('send:links.emptyHint') : t('send:links.freeHint')}
        action={
          isPro ? (
            <Button size='lg' onClick={() => router.navigate('/send')}>
              {t('send:links.share')}
            </Button>
          ) : (
            <Button size='lg' onClick={() => router.push('/account')}>
              {t('settings:account.getPro')}
            </Button>
          )
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingBottom: 72 }
})
