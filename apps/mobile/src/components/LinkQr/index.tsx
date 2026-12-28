import { StyleSheet, View } from 'react-native'
import { buildJoinUrl } from '@altersend/domain'
import { qrColors, QrImage } from '@altersend/components'
import { useTranslation } from '@altersend/locales'

interface LinkQrProps {
  topic: string
  expiresAt: number | null
  size: number
}

const MIN_SIZE = 184
const MAX_SIZE = 264

export function linkQrSize(freeHeight: number): number {
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, freeHeight))
}

export function LinkQr({ topic, expiresAt, size }: LinkQrProps) {
  const { t } = useTranslation(['send'])

  return (
    <View
      style={[styles.frame, { width: size, height: size, backgroundColor: qrColors.background }]}
    >
      {topic ? (
        <QrImage
          value={buildJoinUrl(topic, expiresAt)}
          size={size}
          label={t('send:connection.qrCodeLabel')}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden', borderRadius: 18 }
})
