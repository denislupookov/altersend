import { useSubscriptionStore } from '@altersend/domain'
import { Button, EmptyState, useTheme } from '@altersend/components'
import { CloudIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { openPaywall } from '../../components'

export function NoLinks({ onShare }: { onShare: () => void }) {
  const { t } = useTranslation(['send', 'settings'])
  const { theme } = useTheme()
  const isPro = useSubscriptionStore((state) => state.active)
  const icon = <CloudIcon size={36} color={theme.colors.colorTextMuted} />

  if (isPro) {
    return (
      <div className='flex h-full pb-12'>
        <EmptyState
          icon={icon}
          title={t('send:links.emptyTitle')}
          description={t('send:links.emptyHint')}
          action={<Button onClick={onShare}>{t('send:links.share')}</Button>}
        />
      </div>
    )
  }

  return (
    <div className='flex h-full pb-12'>
      <EmptyState
        icon={icon}
        title={t('send:links.freeTitle')}
        description={t('send:links.freeHint')}
        action={<Button onClick={() => openPaywall()}>{t('settings:account.getPro')}</Button>}
      />
    </div>
  )
}
