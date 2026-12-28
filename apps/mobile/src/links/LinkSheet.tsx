import { StyleSheet, useWindowDimensions, View } from 'react-native'
import {
  buildJoinCode,
  uploadNote,
  uploadProgressText,
  type LinkItem,
  type LinksViewModel
} from '@altersend/domain'
import { Button, ShareCode, UploadProgress } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { LinkQr, linkQrSize, TallSheet } from '@/src/components'
import { useMustStayOpen } from '@/src/lifecycle/backgroundUpload'
import { ElsewhereNote } from './ElsewhereNote'
import { useDeleteLink } from './useDeleteLink'

interface LinkSheetProps {
  open: boolean
  item: LinkItem | null
  links: LinksViewModel
  isCodeCopied: boolean
  isLinkCopied: boolean
  onCopyCode: (item: LinkItem) => void
  onCopyLink: (item: LinkItem) => void
  onClose: () => void
}

const HEIGHT_WITHOUT_QR = 514

export function LinkSheet({
  open,
  item,
  links,
  isCodeCopied,
  isLinkCopied,
  onCopyCode,
  onCopyLink,
  onClose
}: LinkSheetProps) {
  const { t } = useTranslation(['send', 'common'])
  const { height } = useWindowDimensions()
  const mustStayOpen = useMustStayOpen()
  const { ask, dialog } = useDeleteLink(links, onClose)
  const isPaused = item?.upload?.phase === 'paused' && !item.isElsewhere

  const renderBody = () => {
    if (!item) return null
    if (item.isElsewhere) return <ElsewhereNote />
    if (item.upload) {
      const { percent, phase } = item.upload
      return (
        <UploadProgress
          percent={percent}
          title={uploadProgressText(t, item.size, percent)}
          note={uploadNote(t, phase, mustStayOpen)}
        />
      )
    }
    return (
      <>
        <View style={styles.qr}>
          <LinkQr
            topic={item.id}
            expiresAt={item.endsAt}
            size={linkQrSize(height - HEIGHT_WITHOUT_QR)}
          />
        </View>
        <ShareCode
          code={buildJoinCode(item.id, item.endsAt)}
          copyLabel={t('send:share.copyCode')}
          linkLabel={t('send:links.copyLink')}
          copiedLabel={t('common:actions.copied')}
          isCodeCopied={isCodeCopied}
          isLinkCopied={isLinkCopied}
          onCopyCode={() => onCopyCode(item)}
          onLink={() => onCopyLink(item)}
        />
      </>
    )
  }

  const footer = item ? (
    <>
      {isPaused ? (
        <Button size='lg' width='full' onClick={() => links.resume(item)}>
          {t('send:keepOnline.resume')}
        </Button>
      ) : null}
      <Button
        size='lg'
        variant='danger'
        width='full'
        loading={item.isDeleting}
        onClick={() => ask(item)}
      >
        {t('send:links.deleteLink')}
      </Button>
    </>
  ) : null

  return (
    <TallSheet
      open={open}
      title={item?.label ?? ''}
      subtitle={item?.detail}
      footer={footer}
      onClose={onClose}
    >
      {renderBody()}
      {dialog}
    </TallSheet>
  )
}

const styles = StyleSheet.create({
  qr: { paddingTop: 20, paddingBottom: 28 }
})
