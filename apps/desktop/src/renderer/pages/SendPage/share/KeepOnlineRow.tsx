import { useState } from 'react'
import type { SeedExpiryDays } from '@altersend/core'
import type { KeepOnlineViewModel, LinkRoomViewModel } from '@altersend/domain'
import { DetailRow, ListItem, useTheme } from '@altersend/components'
import { CloudCheckIcon, CloudUploadIcon, TrashIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { ConfirmDialog, KeepOnlineMenu, openPaywall, Popover } from '../../../components'
import { KeepOnlineButton } from './KeepOnlineButton'

interface KeepOnlineRowProps {
  keep: KeepOnlineViewModel
  room: LinkRoomViewModel
  onNoRoom: () => void
}

export function KeepOnlineRow({ keep, room, onNoRoom }: KeepOnlineRowProps) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()
  const c = theme.colors
  const [isDeleting, setIsDeleting] = useState(false)
  const fits = room.kind === 'fits'
  const canRetry = keep.retryLabel !== null
  const hasMenu = keep.phase === 'online' || (keep.canStart && !canRetry && fits)

  const press = () => {
    if (hasMenu || keep.isUploading || keep.phase === 'deleting') return
    if (keep.isLocked) return openPaywall()
    if (canRetry) return keep.retry()
    onNoRoom()
  }

  const icon = keep.isOnline ? (
    <span key='online' className='cloud-done'>
      <CloudCheckIcon size={18} color={c.colorInfo} />
    </span>
  ) : (
    <CloudUploadIcon size={18} color={keep.isUploading ? c.colorInfo : c.colorTextSecondary} />
  )

  const showsShortage = keep.canStart && !keep.isFailed && room.shortage !== null

  const row = (
    <div onClick={press}>
      <DetailRow
        icon={icon}
        label={t('send:keepOnline.title')}
        detail={showsShortage ? (room.shortage ?? keep.detail) : keep.detail}
        detailTone={keep.isFailed && keep.phase !== 'paused' ? 'danger' : 'muted'}
        trailing={<KeepOnlineButton keep={keep} hasMenu={hasMenu} />}
      />
    </div>
  )

  return (
    <>
      <Popover trigger={row} disabled={!hasMenu}>
        {(close) => {
          if (keep.isOnline) {
            const askToDelete = () => {
              close()
              setIsDeleting(true)
            }
            return (
              <ListItem
                tone='danger'
                icon={<TrashIcon size={16} />}
                label={t('send:keepOnline.deleteCopy')}
                onClick={askToDelete}
              />
            )
          }
          const start = (days: SeedExpiryDays) => {
            close()
            keep.start(days)
          }
          return (
            <div className='w-[300px]'>
              <KeepOnlineMenu onPick={start} />
            </div>
          )
        }}
      </Popover>
      <ConfirmDialog
        open={isDeleting}
        title={t('send:keepOnline.deleteTitle')}
        message={t('send:keepOnline.deleteBody')}
        confirmLabel={t('common:actions.delete')}
        cancelLabel={t('common:actions.cancel')}
        destructive
        onConfirm={() => {
          setIsDeleting(false)
          keep.remove()
        }}
        onCancel={() => setIsDeleting(false)}
      />
    </>
  )
}
