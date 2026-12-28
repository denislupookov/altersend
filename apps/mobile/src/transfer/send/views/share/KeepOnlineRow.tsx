import { StyleSheet, View } from 'react-native'
import type { KeepOnlineViewModel, LinkRoomViewModel } from '@altersend/domain'
import { DetailRow, RowChevron, UploadRing, useTheme } from '@altersend/components'
import { CloudCheckIcon, CloudUploadIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'

interface KeepOnlineRowProps {
  keep: KeepOnlineViewModel
  room: LinkRoomViewModel
  onOpen: () => void
}

export function KeepOnlineRow({ keep, room, onOpen }: KeepOnlineRowProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const c = theme.colors
  const canRetry = keep.retryLabel !== null
  const hasShortage = keep.canStart && !keep.isFailed && room.shortage !== null
  const isBusy = keep.isUploading || keep.phase === 'deleting'

  const renderValue = () => {
    if (keep.isUploading) return <UploadRing percent={keep.percent} size={24} />
    if (canRetry) {
      return <Text style={[styles.retry, { color: c.colorInfo }]}>{keep.retryLabel}</Text>
    }
    return <Text style={[styles.value, { color: c.colorTextSecondary }]}>{keep.value}</Text>
  }

  return (
    <DetailRow
      icon={
        keep.isOnline ? (
          <CloudCheckIcon size={18} color={c.colorInfo} />
        ) : (
          <CloudUploadIcon size={18} color={isBusy ? c.colorInfo : c.colorTextSecondary} />
        )
      }
      label={t('send:keepOnline.title')}
      detail={hasShortage ? (room.shortage ?? keep.detail) : keep.detail}
      detailTone={keep.isFailed && keep.phase !== 'paused' ? 'danger' : 'muted'}
      trailing={
        <View style={styles.trailing}>
          {renderValue()}
          {canRetry ? null : <RowChevron />}
        </View>
      }
      onPress={canRetry ? keep.retry : onOpen}
    />
  )
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontSize: 15, fontVariant: ['tabular-nums'], lineHeight: 20 },
  retry: { fontSize: 15, fontWeight: '500', lineHeight: 20 }
})
