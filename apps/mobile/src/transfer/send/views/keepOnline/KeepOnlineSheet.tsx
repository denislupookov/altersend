import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import { DEFAULT_SEED_EXPIRY_DAYS, type SeedExpiryDays } from '@altersend/core'
import {
  PLAN_NAME,
  useLinks,
  type KeepOnlineViewModel,
  type LinkRoomViewModel
} from '@altersend/domain'
import { Button, UploadProgress, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { useAccountModel } from '@/src/account'
import { TallSheet } from '@/src/components'
import { Text } from '@/src/components/ThemedText'
import { useDeleteLink } from '@/src/links/useDeleteLink'
import { KeepOnlineChoice } from './KeepOnlineChoice'
import { NoRoom } from './NoRoom'
import { SheetNote } from './SheetNote'
import { SpaceCard } from './SpaceCard'

interface KeepOnlineSheetProps {
  open: boolean
  keep: KeepOnlineViewModel
  room: LinkRoomViewModel
  size: number
  onClose: () => void
  onGetPro: () => void
  onUpgrade: () => void
}

export function KeepOnlineSheet({
  open,
  keep,
  room,
  size,
  onClose,
  onGetPro,
  onUpgrade
}: KeepOnlineSheetProps) {
  const { t, i18n } = useTranslation(['send', 'common', 'settings'])
  const { theme } = useTheme()
  const links = useLinks(t, i18n.resolvedLanguage ?? i18n.language)
  const { ask, dialog } = useDeleteLink(links)
  const [days, setDays] = useState<SeedExpiryDays>(DEFAULT_SEED_EXPIRY_DAYS)
  const hasNoRoom = keep.canStart && room.kind !== 'fits'
  const { canUpgrade, prepareStore } = useAccountModel()
  const isInProgress = keep.isUploading || keep.phase === 'paused'

  useEffect(() => {
    if (hasNoRoom) prepareStore()
  }, [hasNoRoom, prepareStore])

  const closeAnd = (act: () => void) => () => {
    onClose()
    act()
  }

  const title = () => {
    if (keep.isOnline) return t('send:keepOnline.onlineTitle')
    return hasNoRoom ? room.title : t('send:keepOnline.title')
  }

  const renderBody = () => {
    if (isInProgress) {
      return (
        <UploadProgress percent={keep.percent} title={keep.progressText} note={keep.progressNote} />
      )
    }
    if (keep.isOnline) {
      return (
        <>
          <SheetNote>{keep.onlineText}</SheetNote>
          {room.space ? <SpaceCard space={room.space} size={size} /> : null}
        </>
      )
    }
    if (hasNoRoom) {
      return (
        <NoRoom
          room={room}
          size={size}
          items={links.items}
          isMaxOnSale={canUpgrade}
          onDelete={ask}
        />
      )
    }
    return <KeepOnlineChoice keep={keep} room={room} size={size} days={days} onPick={setDays} />
  }

  const renderFooter = () => {
    if (isInProgress) {
      return (
        <>
          {keep.retryLabel ? (
            <Button size='lg' width='full' onClick={keep.retry}>
              {keep.retryLabel}
            </Button>
          ) : null}
          <Button size='lg' variant='secondary' width='full' onClick={closeAnd(keep.cancel)}>
            {t('send:keepOnline.cancel')}
          </Button>
        </>
      )
    }
    if (keep.isOnline) {
      return (
        <>
          <Text style={[styles.hint, { color: theme.colors.colorTextMuted }]}>
            {t('send:keepOnline.deleteHint')}
          </Text>
          <Button
            size='lg'
            variant='danger'
            width='full'
            loading={keep.phase === 'deleting'}
            onClick={closeAnd(keep.remove)}
          >
            {t('send:keepOnline.deleteCopy')}
          </Button>
        </>
      )
    }
    if (hasNoRoom && canUpgrade && room.fitsBiggerPlan) {
      return (
        <>
          <Button size='lg' width='full' onClick={closeAnd(onUpgrade)}>
            {t('settings:account.upgradeToPlan', { plan: PLAN_NAME.max })}
          </Button>
          <Button size='lg' variant='secondary' width='full' onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
        </>
      )
    }
    if (hasNoRoom) {
      return (
        <Button size='lg' width='full' onClick={onClose}>
          {t('common:actions.close')}
        </Button>
      )
    }
    if (keep.isLocked) {
      return (
        <Button size='lg' width='full' onClick={closeAnd(onGetPro)}>
          {t('settings:account.getPro')}
        </Button>
      )
    }
    return (
      <Button size='lg' width='full' onClick={closeAnd(() => keep.start(days))}>
        {t('send:keepOnline.start')}
      </Button>
    )
  }

  return (
    <TallSheet open={open} title={title()} footer={renderFooter()} onClose={onClose}>
      {renderBody()}
      {dialog}
    </TallSheet>
  )
}

const styles = StyleSheet.create({
  hint: { paddingBottom: 2, fontSize: 13, lineHeight: 18, textAlign: 'center' }
})
