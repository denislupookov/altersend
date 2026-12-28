import { Pressable } from 'react-native'
import type { OfflineDeviceRow } from '@altersend/domain'
import { Button, DetailRow, useTheme } from '@altersend/components'
import { deviceIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface OfflineDeviceProps {
  row: OfflineDeviceRow
  onSend: () => void
  onHold: () => void
}

const LABELS: Record<OfflineDeviceRow['action'], string> = {
  invite: 'common:labels.send',
  inviting: 'send:share.sending',
  'invite-sent': 'send:status.waiting',
  'invite-offline': 'common:labels.send'
}

export function OfflineDevice({ row, onSend, onHold }: OfflineDeviceProps) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()
  const Icon = deviceIcon(row.deviceType)
  const isBusy = row.action === 'inviting' || row.action === 'invite-sent'

  return (
    <Pressable onLongPress={onHold} onPress={isBusy ? undefined : onSend}>
      <DetailRow
        icon={<Icon size={18} color={theme.colors.colorTextSecondary} />}
        label={row.name}
        detail={row.subtitle}
        detailTone={row.subtitleTone}
        trailing={
          <Button size='sm' variant='secondary' disabled={isBusy} loading={isBusy} onClick={onSend}>
            {t(LABELS[row.action])}
          </Button>
        }
      />
    </Pressable>
  )
}
