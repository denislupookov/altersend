import type { ReactNode } from 'react'
import type { LinkItem } from '@altersend/domain'
import { Button, DetailRow, RowActions, useTheme } from '@altersend/components'
import { CloudCheckIcon, CloudUploadIcon, TrashIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface LinkListRowProps {
  item: LinkItem
  actions?: ReactNode
  onDelete: () => void
  onOpen?: () => void
}

export function LinkListRow({ item, actions, onDelete, onOpen }: LinkListRowProps) {
  const { t } = useTranslation(['send'])
  const { colorInfo, colorTextSecondary } = useTheme().theme.colors
  const isPaused = item.upload?.phase === 'paused'
  const Icon = item.upload ? CloudUploadIcon : CloudCheckIcon

  return (
    <div className='flex h-[72px] items-center border-b border-border-primary last:border-b-0'>
      <div className='min-w-0 flex-1'>
        <DetailRow
          icon={<Icon size={18} color={isPaused ? colorTextSecondary : colorInfo} />}
          label={item.label}
          detail={item.detail}
          onPress={onOpen}
        />
      </div>
      <div className='shrink-0 pl-3'>
        <RowActions>
          {actions}
          <Button
            size='md'
            variant='ghost'
            iconOnly
            loading={item.isDeleting}
            aria-label={`${t('send:links.deleteLink')} ${item.label}`}
            icon={<TrashIcon size={18} />}
            onClick={onDelete}
          />
        </RowActions>
      </div>
    </div>
  )
}
