import type { SeedExpiryDays } from '@altersend/core'
import {
  useAccount,
  useLinks,
  type KeepOnlineViewModel,
  type LinkRoomViewModel
} from '@altersend/domain'
import { Modal } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { KeepOnlineChoices, LinkListRow, useDeleteLink } from '../../../components'
import { accountAdapter } from '../../../lifecycle/account'
import { RoomFooter } from './RoomFooter'

interface RoomWindowProps {
  open: boolean
  keep: KeepOnlineViewModel
  room: LinkRoomViewModel
  onClose: () => void
  onStillNoRoom: () => void
}

export function RoomWindow({ open, keep, room, onClose, onStillNoRoom }: RoomWindowProps) {
  const { t, i18n } = useTranslation(['send', 'common'])
  const links = useLinks(t, i18n.resolvedLanguage ?? i18n.language)
  const { ask, dialog } = useDeleteLink(links)
  const { canUpgrade } = useAccount(accountAdapter)
  const biggestFirst = [...links.items].sort((a, b) => b.size - a.size)

  const start = (days: SeedExpiryDays) => {
    onClose()
    keep.start(days)
  }

  const startAfterUpgrade = () => {
    keep
      .startIfItFits()
      .then((hasStarted) => {
        if (!hasStarted) onStillNoRoom()
      })
      .catch((err: unknown) => console.warn('RoomWindow: start after upgrade failed', err))
  }

  return (
    <>
      <Modal
        open={open && keep.canStart}
        title={room.title}
        closeLabel={t('common:actions.close')}
        onClose={onClose}
      >
        <div className='px-4 pb-4'>
          <p className='m-0 text-[14px] leading-relaxed text-text-muted'>{room.message}</p>
          {room.kind === 'fits' && (
            <div className='-mx-3 pt-2'>
              <KeepOnlineChoices onPick={start} />
            </div>
          )}
          {room.kind === 'full' && (
            <div className='max-h-[min(320px,42vh)] overflow-y-auto pt-3'>
              {biggestFirst.map((item) => (
                <LinkListRow key={item.id} item={item} onDelete={() => ask(item)} />
              ))}
            </div>
          )}
          {room.kind !== 'fits' && (
            <RoomFooter
              canUpgrade={canUpgrade && room.fitsBiggerPlan}
              onClose={onClose}
              onUpgraded={startAfterUpgrade}
            />
          )}
        </div>
      </Modal>
      {dialog}
    </>
  )
}
