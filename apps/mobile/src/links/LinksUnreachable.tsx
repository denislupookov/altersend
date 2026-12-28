import { StyleSheet, View } from 'react-native'
import { Button, EmptyState, useTheme } from '@altersend/components'
import { CloudOffIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

const ICON_SIZE = 40

export function LinksUnreachable({ onRetry }: { onRetry: () => Promise<void> }) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()

  return (
    <View style={styles.page}>
      <EmptyState
        size='md'
        icon={<CloudOffIcon size={ICON_SIZE} color={theme.colors.colorTextMuted} />}
        title={t('send:links.unreachableTitle')}
        description={t('send:links.unreachableHint')}
        action={
          <Button size='lg' onClick={onRetry}>
            {t('common:actions.tryAgain')}
          </Button>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingBottom: 72 }
})
