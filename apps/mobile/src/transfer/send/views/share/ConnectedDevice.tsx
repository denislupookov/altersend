import { Pressable } from 'react-native'
import type { ConnectedDeviceRow } from '@altersend/domain'
import { Button, DetailRow, PeerInitials, ProTag, useTheme } from '@altersend/components'
import { deviceIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface ConnectedDeviceProps {
  row: ConnectedDeviceRow
  onPair: () => void
  onHold: () => void
}

export function ConnectedDevice({ row, onPair, onHold }: ConnectedDeviceProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const c = theme.colors
  const Icon = row.deviceType ? deviceIcon(row.deviceType) : null

  const renderTrailing = () => {
    if (row.status) return undefined
    if (row.action === 'pair') {
      return (
        <Button size='sm' variant='secondary' onClick={onPair}>
          {t('send:peer.pair')}
        </Button>
      )
    }
    if (row.action === 'pair-requested') {
      return (
        <Button size='sm' variant='secondary' loading>
          {t('send:peer.requested')}
        </Button>
      )
    }
    return undefined
  }

  return (
    <Pressable onLongPress={onHold}>
      <DetailRow
        icon={
          Icon ? <Icon size={18} color={c.colorTextSecondary} /> : <PeerInitials name={row.name} />
        }
        tone={Icon ? 'default' : 'info'}
        label={row.name}
        labelAccessory={row.peerPro ? <ProTag label={t('send:peer.pro')} /> : undefined}
        detail={row.subtitle}
        detailTone={row.subtitleTone}
        status={row.status}
        progressPercent={row.progressPercent}
        trailing={renderTrailing()}
      />
    </Pressable>
  )
}
