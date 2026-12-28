import {
  formatFileSize,
  formatTextSnippetPreview,
  groupSelectedFiles,
  linkLabel,
  summarizeLink,
  useTransferStore,
  type ShareViewModel
} from '@altersend/domain'
import { LinkRow, useTheme } from '@altersend/components'
import { ChevronDownIcon, FolderIcon, MessageSquareIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { Popover } from '../../../components'

export function FilesLine({ vm }: { vm: ShareViewModel }) {
  const { t } = useTranslation(['send', 'common'])
  const { theme } = useTheme()
  const c = theme.colors
  const label = linkLabel(summarizeLink(useTransferStore((state) => state.selectedFiles)), t)
  const rows = groupSelectedFiles(vm.files)
  const lastIndex = rows.length + vm.texts.length - 1

  return (
    <Popover
      align='left'
      trigger={
        <button
          type='button'
          aria-label={t('send:share.showFiles')}
          className='mt-1 flex max-w-full cursor-pointer items-center gap-2 border-none bg-transparent p-0 text-[14px] leading-6 text-text-secondary hover:text-text-primary'
        >
          <span className='truncate'>
            {vm.totalSize > 0 ? `${label}, ${formatFileSize(vm.totalSize)}` : label}
          </span>
          <ChevronDownIcon size={14} color={c.colorTextMuted} />
        </button>
      }
    >
      {() => (
        <div className='max-h-[280px] w-[340px] overflow-y-auto'>
          {rows.map((row, index) =>
            row.kind === 'folder' ? (
              <LinkRow
                key={`folder:${row.name}`}
                bare
                compact
                icon={<FolderIcon size={16} color={c.colorTextSecondary} />}
                label={row.name}
                subtitle={`${t('common:files.count', { count: row.files.length })}, ${formatFileSize(row.totalSize)}`}
                isFirst={index === 0}
                isLast={index === lastIndex}
              />
            ) : (
              <LinkRow
                key={row.file.path}
                bare
                compact
                file
                label={row.file.name}
                size={row.file.size}
                isFirst={index === 0}
                isLast={index === lastIndex}
              />
            )
          )}
          {vm.texts.map((text, index) => (
            <LinkRow
              key={text.path}
              bare
              compact
              icon={<MessageSquareIcon size={16} color={c.colorInfo} />}
              iconBackground={c.colorInfoSubtle}
              label={formatTextSnippetPreview(text.content)}
              subtitle={t('common:files.text')}
              isFirst={rows.length + index === 0}
              isLast={rows.length + index === lastIndex}
            />
          ))}
        </div>
      )}
    </Popover>
  )
}
