import type { ReactNode } from 'react'
import type { LinkItem } from '@altersend/domain'
import { DetailRow, useTheme } from '@altersend/components'
import { CloudCheckIcon, CloudUploadIcon } from '@altersend/components/icons'

interface LinkListRowProps {
  item: LinkItem
  trailing?: ReactNode
  onOpen?: () => void
}

export function LinkListRow({ item, trailing, onOpen }: LinkListRowProps) {
  const { colorInfo, colorTextSecondary } = useTheme().theme.colors
  const Icon = item.upload ? CloudUploadIcon : CloudCheckIcon
  const isPaused = item.upload?.phase === 'paused'

  return (
    <DetailRow
      icon={<Icon size={18} color={isPaused ? colorTextSecondary : colorInfo} />}
      label={item.label}
      detail={item.detail}
      trailing={trailing}
      onPress={onOpen}
    />
  )
}
