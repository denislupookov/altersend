import { useState } from 'react'
import { useKeepOnline, useLinkRoom, useShareViewModel } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { useToast } from '../../components'
import { FinishButton } from './share/FinishButton'
import { KeepOnlineRow } from './share/KeepOnlineRow'
import { RoomWindow } from './share/RoomWindow'
import { ShareDevices } from './share/ShareDevices'
import { ShareHeading } from './share/ShareHeading'
import { ShareCodeField } from './share/ShareCodeField'
import { ShareQr } from './share/ShareQr'
import { useCopyShareLink } from './share/useCopyShareLink'
import './share/share.css'

export function ShareView() {
  const { t, i18n } = useTranslation(['send', 'common', 'settings'])
  const toast = useToast()
  const vm = useShareViewModel(t, {
    onPeerJoined: (peer) =>
      toast.show({
        title: peer.isKnown
          ? t('send:status.deviceConnected', { name: peer.name })
          : t('send:status.peerConnected'),
        durationMs: 2500
      }),
    onPeerPaired: (peer) =>
      toast.show({ title: t('send:status.pairedToast', { name: peer.name }), durationMs: 2500 }),
    onInviteFailed: (peer) =>
      toast.show({
        title: t('send:status.inviteFailedToast', { name: peer.name }),
        hint: t('send:status.inviteFailedHint'),
        variant: 'error',
        durationMs: 3500
      }),
    onPeerOutdated: () =>
      toast.show({ title: t('send:status.peerOutdated'), variant: 'error', durationMs: 4000 })
  })
  const keep = useKeepOnline(t, i18n.resolvedLanguage ?? i18n.language, {
    topic: vm.topic,
    totalSize: vm.totalSize,
    mustStayOpen: true
  })
  const room = useLinkRoom(t, vm.totalSize)
  const share = useCopyShareLink(vm, keep)
  const [isRoomOpen, setIsRoomOpen] = useState(false)

  return (
    <div className='flex h-full min-h-0 flex-col'>
      <ShareHeading vm={vm} />
      <div className='scroll-page @container mt-7 min-h-0 flex-1'>
        <div className='flex gap-8 @max-[600px]:flex-col-reverse @max-[600px]:gap-6'>
          <ShareQr topic={vm.topic} expiresAt={keep.expiresAt} />
          <div className='flex min-w-0 flex-1 flex-col justify-center gap-5'>
            <ShareCodeField {...share} />
            {keep.isAvailable && (
              <KeepOnlineRow keep={keep} room={room} onNoRoom={() => setIsRoomOpen(true)} />
            )}
          </div>
        </div>
        <ShareDevices vm={vm} />
      </div>
      <div className='mt-6 flex shrink-0 justify-end'>
        <FinishButton keep={keep} />
      </div>
      {(isRoomOpen || room.kind !== 'fits') && (
        <RoomWindow
          open={isRoomOpen}
          keep={keep}
          room={room}
          onClose={() => setIsRoomOpen(false)}
          onStillNoRoom={() => setIsRoomOpen(true)}
        />
      )}
    </div>
  )
}
