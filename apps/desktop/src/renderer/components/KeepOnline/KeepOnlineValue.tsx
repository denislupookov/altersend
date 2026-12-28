import { useTheme } from '@altersend/components'
import { ChevronDownIcon } from '@altersend/components/icons'
import './keepOnline.css'

interface KeepOnlineValueProps {
  value: string
  hasMenu: boolean
}

export function KeepOnlineValue({ value, hasMenu }: KeepOnlineValueProps) {
  const { theme } = useTheme()

  return (
    <span className='keep-content text-[13px] text-text-primary'>
      {value}
      {hasMenu && <ChevronDownIcon size={14} color={theme.colors.colorTextMuted} />}
    </span>
  )
}
