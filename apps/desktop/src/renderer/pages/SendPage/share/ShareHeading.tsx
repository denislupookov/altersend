import { formatItemsCount, type ShareViewModel } from '@altersend/domain'
import { UploadRing } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { FilesLine } from './FilesLine'

const ARC = 30

export function ShareHeading({ vm }: { vm: ShareViewModel }) {
  const { t } = useTranslation(['send', 'common'])
  const items = formatItemsCount(vm.files.length, vm.texts.length, t)
  const isWaiting = vm.phase === 'waiting'

  return (
    <div className='shrink-0'>
      <div className='flex items-center gap-2.5'>
        <h2 className='m-0 text-[23px] font-title leading-[1.2] tracking-[-0.02em] text-text-primary'>
          {t('send:share.title', { items })}
        </h2>
        <span
          role='status'
          aria-label={isWaiting ? t('send:share.waiting') : t('send:status.peerConnected')}
          className={`flex transition-opacity duration-300 ${isWaiting ? '' : 'opacity-0'}`}
        >
          <UploadRing percent={ARC} size={16} />
        </span>
      </div>
      <FilesLine vm={vm} />
    </div>
  )
}
