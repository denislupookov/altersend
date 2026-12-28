import type { KeepOnlineViewModel } from '@altersend/domain'
import { Button } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { KeepOnlineValue } from '../../../components'
import { CancelUploadRing } from './CancelUploadRing'

interface KeepOnlineButtonProps {
  keep: KeepOnlineViewModel
  hasMenu: boolean
}

export function KeepOnlineButton({ keep, hasMenu }: KeepOnlineButtonProps) {
  const { t } = useTranslation(['common'])

  if (keep.isUploading) {
    return (
      <span className='-mr-[3px] flex'>
        <Button
          size='lg'
          variant='ghost'
          iconOnly
          pill
          aria-label={t('common:actions.cancel')}
          onClick={keep.cancel}
        >
          <CancelUploadRing percent={keep.percent} />
        </Button>
      </span>
    )
  }

  return (
    <Button size='sm' variant='secondary' loading={keep.phase === 'deleting'}>
      <KeepOnlineValue key={keep.phase} value={keep.retryLabel ?? keep.value} hasMenu={hasMenu} />
    </Button>
  )
}
