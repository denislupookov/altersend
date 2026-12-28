import { Button, useTheme } from '@altersend/components'
import { ClockIcon, UnlinkIcon } from '@altersend/components/icons'
import { getLinkEndCopy, type LinkEnd } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'

export interface LinkEndedScreenProps {
  end: LinkEnd
  onReset: () => void
}

const ICONS = { expired: ClockIcon, gone: UnlinkIcon } as const

export function LinkEndedScreen({ end, onReset }: LinkEndedScreenProps) {
  const { t } = useTranslation(['web', 'receive'])
  const { theme } = useTheme()
  const { title, description } = getLinkEndCopy(t, end)
  const Icon = ICONS[end]

  return (
    <div className='flex w-full max-w-[420px] flex-1 flex-col items-center justify-center pb-10 text-center'>
      <span className='flex h-14 w-14 items-center justify-center rounded-full bg-background-subtle'>
        <Icon size={24} color={theme.colors.colorTextSecondary} />
      </span>
      <h1 className='m-0 mt-5 text-[22px] font-title leading-tight tracking-[-0.025em] text-text-primary'>
        {title}
      </h1>
      <p className='m-0 mt-2 text-[15px] leading-relaxed text-text-muted'>{description}</p>
      <div className='mt-6'>
        <Button variant='secondary' size='md' onClick={onReset}>
          {t('web:download.enterAnother')}
        </Button>
      </div>
    </div>
  )
}
