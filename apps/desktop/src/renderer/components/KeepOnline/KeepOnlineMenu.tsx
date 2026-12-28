import { useTranslation } from '@altersend/locales'
import { KeepOnlineChoices, type KeepOnlineChoicesProps } from './KeepOnlineChoices'

export function KeepOnlineMenu(props: KeepOnlineChoicesProps) {
  const { t } = useTranslation(['send'])

  return (
    <>
      <KeepOnlineChoices {...props} />
      <p className='mx-0 mb-0 mt-1 border-t border-border-primary px-3 pb-2.5 pt-2.5 text-[12px] leading-[1.5] text-text-muted'>
        {t('send:keepOnline.encrypted')}
      </p>
    </>
  )
}
