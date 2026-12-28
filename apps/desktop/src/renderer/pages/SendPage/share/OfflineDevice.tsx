import type { OfflineDeviceRow } from '@altersend/domain'
import { Button, LinkRow, useTheme } from '@altersend/components'
import { deviceIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface OfflineDeviceProps {
  row: OfflineDeviceRow
  onSend: () => void
}

const LABELS: Record<OfflineDeviceRow['action'], string> = {
  invite: 'common:labels.send',
  inviting: 'send:share.sending',
  'invite-sent': 'send:status.waiting',
  'invite-offline': 'common:labels.send'
}

export function OfflineDevice({ row, onSend }: OfflineDeviceProps) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()
  const Icon = deviceIcon(row.deviceType)
  const isBusy = row.action === 'inviting' || row.action === 'invite-sent'

  return (
    <LinkRow
      standalone
      compact
      icon={<Icon size={18} color={theme.colors.colorTextSecondary} />}
      label={row.name}
      subtitle={row.subtitle}
      subtitleTone={row.subtitleTone}
      onPress={isBusy ? undefined : onSend}
      trailing={
        <Button size='sm' variant='surface' loading={isBusy}>
          {t(LABELS[row.action])}
        </Button>
      }
    />
  )
}
