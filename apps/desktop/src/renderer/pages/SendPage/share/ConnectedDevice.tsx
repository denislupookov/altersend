import type { ConnectedDeviceRow } from '@altersend/domain'
import { Button, LinkRow, PeerInitials, ProTag, useTheme } from '@altersend/components'
import { deviceIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface ConnectedDeviceProps {
  row: ConnectedDeviceRow
  onPair: () => void
}

export function ConnectedDevice({ row, onPair }: ConnectedDeviceProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const c = theme.colors
  const Icon = row.deviceType ? deviceIcon(row.deviceType) : null

  const renderTrailing = () => {
    if (row.status) return undefined
    if (row.action === 'pair') {
      return (
        <Button size='sm' variant='surface' onClick={onPair}>
          {t('send:peer.pair')}
        </Button>
      )
    }
    if (row.action === 'pair-requested') {
      return (
        <Button size='sm' variant='surface' loading>
          {t('send:peer.requested')}
        </Button>
      )
    }
    return undefined
  }

  return (
    <LinkRow
      standalone
      compact
      icon={
        Icon ? <Icon size={18} color={c.colorTextSecondary} /> : <PeerInitials name={row.name} />
      }
      iconBackground={Icon ? undefined : c.colorInfoSubtle}
      label={row.name}
      labelAccessory={row.peerPro ? <ProTag label={t('send:peer.pro')} /> : undefined}
      subtitle={row.subtitle}
      subtitleTone={row.subtitleTone}
      status={row.status}
      progressPercent={row.progressPercent}
      trailing={renderTrailing()}
    />
  )
}
