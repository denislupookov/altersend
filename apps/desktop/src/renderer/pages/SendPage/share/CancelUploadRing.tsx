import { UploadRing, useTheme } from '@altersend/components'
import { CloseIcon } from '@altersend/components/icons'

interface CancelUploadRingProps {
  percent: number
}

export function CancelUploadRing({ percent }: CancelUploadRingProps) {
  const { theme } = useTheme()

  return (
    <span className='keep-content relative -my-2 h-[34px] w-[34px]'>
      <span className='absolute inset-0'>
        <UploadRing percent={percent} size={34} />
      </span>
      <CloseIcon size={16} color={theme.colors.colorTextSecondary} />
    </span>
  )
}
