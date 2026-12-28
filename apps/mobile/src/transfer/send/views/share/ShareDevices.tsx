import { StyleSheet, View } from 'react-native'
import type { DeviceRow, ShareViewModel } from '@altersend/domain'
import { DetailRow, UploadRing, fontWeight, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { Text } from '@/src/components/ThemedText'
import { ConnectedDevice } from './ConnectedDevice'
import { OfflineDevice } from './OfflineDevice'

const ARC = 30

interface ShareDevicesProps {
  vm: ShareViewModel
  onHold: (row: DeviceRow) => void
}

export function ShareDevices({ vm, onHold }: ShareDevicesProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()

  return (
    <View style={styles.section}>
      <Text
        accessibilityRole='header'
        style={[styles.heading, { color: theme.colors.colorTextPrimary }]}
      >
        {t('send:share.devices')}
      </Text>
      {vm.devices.map((row) =>
        row.kind === 'connected' ? (
          <ConnectedDevice
            key={row.peerKey}
            row={row}
            onPair={() => vm.pair(row.peerKey)}
            onHold={() => onHold(row)}
          />
        ) : (
          <OfflineDevice
            key={row.peerKey}
            row={row}
            onSend={() => vm.invite(row.peerKey)}
            onHold={() => onHold(row)}
          />
        )
      )}
      {vm.hasDevices ? null : (
        <DetailRow
          icon={<UploadRing percent={ARC} size={20} />}
          tone='plain'
          label={t('send:share.waiting')}
          detail={t('send:share.waitingHint')}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { paddingTop: 28 },
  heading: {
    paddingBottom: 4,
    fontSize: 17,
    fontWeight: fontWeight.fontWeightTitle,
    lineHeight: 22
  }
})
