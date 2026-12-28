import type { ShareViewModel } from '@altersend/domain'
import { LinkRow, UploadRing } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { ConnectedDevice } from './ConnectedDevice'
import { OfflineDevice } from './OfflineDevice'

const ARC = 30

export function ShareDevices({ vm }: { vm: ShareViewModel }) {
  const { t } = useTranslation(['send'])

  return (
    <section className='mt-7'>
      <h3 className='m-0 pb-3 text-[17px] font-title leading-[22px] text-text-primary'>
        {t('send:share.devices')}
      </h3>
      <div className='flex flex-col gap-1.5 [&>*]:min-h-[62px]'>
        {vm.devices.map((row) =>
          row.kind === 'connected' ? (
            <ConnectedDevice key={row.peerKey} row={row} onPair={() => vm.pair(row.peerKey)} />
          ) : (
            <OfflineDevice key={row.peerKey} row={row} onSend={() => vm.invite(row.peerKey)} />
          )
        )}
        {!vm.hasDevices && (
          <LinkRow
            standalone
            compact
            icon={<UploadRing percent={ARC} size={20} />}
            iconBackground='transparent'
            label={t('send:share.waiting')}
            subtitle={t('send:share.waitingHint')}
          />
        )}
      </div>
    </section>
  )
}
