import { StyleSheet } from 'react-native'
import type { SeedExpiryDays } from '@altersend/core'
import type { KeepOnlineViewModel, LinkRoomViewModel } from '@altersend/domain'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { DayChoice, SheetCard } from '@/src/components'
import { Text } from '@/src/components/ThemedText'
import { SheetNote } from './SheetNote'
import { SpaceCard } from './SpaceCard'

interface KeepOnlineChoiceProps {
  keep: KeepOnlineViewModel
  room: LinkRoomViewModel
  size: number
  days: SeedExpiryDays
  onPick: (days: SeedExpiryDays) => void
}

export function KeepOnlineChoice({ keep, room, size, days, onPick }: KeepOnlineChoiceProps) {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()

  const renderSpace = () => {
    if (!keep.isLocked) return room.space && <SpaceCard isAdding space={room.space} size={size} />
    if (!room.planSpace.pro) return null
    return (
      <SheetCard padded heading={t('send:keepOnline.withPro')}>
        <Text style={[styles.proSpace, { color: theme.colors.colorTextPrimary }]}>
          {t('send:keepOnline.proSpace', { size: room.planSpace.pro })}
        </Text>
      </SheetCard>
    )
  }

  return (
    <>
      <SheetNote>{t('send:keepOnline.explain')}</SheetNote>
      <DayChoice days={days} onPick={onPick} />
      {renderSpace()}
    </>
  )
}

const styles = StyleSheet.create({
  proSpace: { fontSize: 17, fontWeight: '500', lineHeight: 22 }
})
