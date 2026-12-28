import { Button, EmptyState, useTheme } from '@altersend/components'
import { CloudOffIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

export function LinksUnreachable({ onRetry }: { onRetry: () => Promise<void> }) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()

  return (
    <div className='flex h-full pb-12'>
      <EmptyState
        icon={<CloudOffIcon size={36} color={theme.colors.colorTextMuted} />}
        title={t('send:links.unreachableTitle')}
        description={t('send:links.unreachableHint')}
        action={<Button onClick={onRetry}>{t('common:actions.tryAgain')}</Button>}
      />
    </div>
  )
}
