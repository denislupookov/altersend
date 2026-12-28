import { Button, DetailRow, useTheme } from '@altersend/components'
import { CloudUploadIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { KeepOnlineMenu, KeepOnlineValue } from '../KeepOnline'
import { MENU_SURFACE } from '../Popover'
import { CursorArrow } from './CursorArrow'

const ignorePick = () => undefined

export function KeepOnlinePicture() {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()

  return (
    <div className='relative w-[420px] shrink-0'>
      <DetailRow
        icon={<CloudUploadIcon size={18} color={theme.colors.colorTextSecondary} />}
        label={t('send:keepOnline.title')}
        detail={t('send:keepOnline.offHint')}
        trailing={
          <Button size='sm' variant='secondary'>
            <KeepOnlineValue value={t('send:keepOnline.off')} hasMenu />
          </Button>
        }
      />
      <div className={`relative ${MENU_SURFACE}`}>
        <KeepOnlineMenu highlighted={7} onPick={ignorePick} />
        <div className='absolute left-1/2 top-[78px]'>
          <CursorArrow />
        </div>
      </div>
    </div>
  )
}
