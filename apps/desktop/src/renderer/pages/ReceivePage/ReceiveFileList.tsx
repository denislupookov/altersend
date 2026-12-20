import type { ReactNode } from 'react'
import { DownloadRow, ReceivedTextGroup, RowGroup, rowKey } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import {
  formatTransferRate,
  getDownloadRowLabels,
  isReceiveRowLocked,
  useReceiveActions,
  useReceiveDownloads,
  type ReceiveRow
} from '@altersend/domain'
import { TransferActionGroup } from '../../components'
import { bridgeApi } from '../../api/bridgeApi'

function openSavedFile(filePath: string): void {
  bridgeApi
    .openFile(filePath)
    .then((err) => {
      if (err) console.error('ReceiveFileList: failed to open', filePath, err)
    })
    .catch((err) => console.error('ReceiveFileList: failed to open', filePath, err))
}

interface ReceiveFileListProps {
  pendingLabel?: string
  hideFilesTitle?: boolean
  footer?: ReactNode
  rows?: ReceiveRow[]
  lockedKeys?: ReadonlySet<string>
  rowsFooter?: ReactNode
}

export function ReceiveFileList({
  pendingLabel,
  hideFilesTitle,
  footer,
  rows,
  lockedKeys,
  rowsFooter
}: ReceiveFileListProps) {
  const { t } = useTranslation(['receive', 'common', 'errors', 'send'])
  const downloads = useReceiveDownloads()
  const actions = useReceiveActions(downloads)
  const visibleRows = rows ?? downloads.rows
  const lock = { label: t('receive:relayLimit.locked'), tag: t('send:peer.pro') }

  return (
    <div className='flex h-full min-h-0 w-full flex-1 flex-col'>
      <div className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto pr-1'>
        {visibleRows.length > 0 ? (
          <RowGroup title={hideFilesTitle ? undefined : t('common:files.files')}>
            {visibleRows.map((row, index) => (
              <DownloadRow
                key={rowKey(row)}
                row={row}
                locked={lockedKeys && isReceiveRowLocked(row, lockedKeys) ? lock : undefined}
                states={downloads.states}
                rates={downloads.rates}
                rateLabelFor={(rate) => formatTransferRate(rate, t)}
                labelsFor={(display) => getDownloadRowLabels(t, display, pendingLabel)}
                transferActive={downloads.isDownloading}
                inert={pendingLabel !== undefined}
                isFirst={index === 0}
                compact
                onResume={actions.resumeFile}
                onPause={actions.pauseFile}
                onOpen={(_offer, savedTo) => openSavedFile(savedTo)}
                onPauseFolder={actions.pauseFolder}
                onResumeFolder={actions.resumeFolder}
              />
            ))}
            {rowsFooter}
          </RowGroup>
        ) : null}

        <ReceivedTextGroup
          texts={downloads.textOffers}
          t={t}
          writeText={(content) => navigator.clipboard.writeText(content)}
          onOpenLink={(url) =>
            bridgeApi.openExternalUrl(url).catch((err: unknown) => {
              console.error('ReceiveFileList: open link failed', err)
            })
          }
        />
      </div>

      {footer ? (
        <div className='mt-4 shrink-0'>
          <TransferActionGroup>{footer}</TransferActionGroup>
        </div>
      ) : null}
    </div>
  )
}
