import { useEffect, useState } from 'react'
import { useCopiedFlag, useLinks, useSubscriptionStore, type LinkItem } from '@altersend/domain'
import { Button, Modal, UploadRing } from '@altersend/components'
import { CheckIcon, CopyIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { copyJoinCode, copyWebLink } from '../../api/webLink'
import {
  LinkCode,
  LinkListRow,
  openPaywall,
  TransferCardFrame,
  useDeleteLink,
  useToast
} from '../../components'
import { captureException } from '../../sentry'
import { LinksLoading } from './LinksLoading'
import { LinksUnreachable } from './LinksUnreachable'
import { NoLinks } from './NoLinks'

const TOAST_MS = 2500

interface LinksPageProps {
  openTopic: string | null
  onOpened: () => void
  onShare: () => void
}

const linkCopyId = (id: string) => `link:${id}`

const isOnlineHere = (item: LinkItem) => item.upload === null && !item.isElsewhere

export default function LinksPage({ openTopic, onOpened, onShare }: LinksPageProps) {
  const { t, i18n } = useTranslation(['send', 'common', 'settings'])
  const toast = useToast()
  const links = useLinks(t, i18n.resolvedLanguage ?? i18n.language)
  const { ask, dialog } = useDeleteLink(links)
  const { copiedId, flashCopied } = useCopiedFlag()
  const [openedId, setOpenedId] = useState<string | null>(null)
  const { items } = links
  const hasEnded = useSubscriptionStore((state) => state.hasEnded)
  const opened = items.find((item) => item.id === openedId && isOnlineHere(item))

  useEffect(() => {
    if (!openTopic) return
    setOpenedId(openTopic)
    onOpened()
  }, [openTopic, onOpened])

  const copyLink = ({ id, endsAt }: LinkItem) => {
    copyWebLink(id, endsAt)
      .then(() => {
        flashCopied(linkCopyId(id))
        toast.show({ title: t('send:links.copied'), durationMs: TOAST_MS })
      })
      .catch((error: unknown) => captureException(error, 'copyWebLink'))
  }

  const copyCode = ({ id, endsAt }: LinkItem) => {
    copyJoinCode(id, endsAt)
      .then(() => {
        flashCopied(id)
        toast.show({ title: t('send:share.codeCopied'), durationMs: TOAST_MS })
      })
      .catch((error: unknown) => captureException(error, 'copyJoinCode'))
  }

  const renderActions = (item: LinkItem) => {
    if (item.upload?.phase === 'paused' && !item.isElsewhere) {
      return (
        <Button size='md' variant='ghost' onClick={() => links.resume(item)}>
          {t('send:keepOnline.resume')}
        </Button>
      )
    }
    if (item.upload && !item.isElsewhere) {
      return (
        <span className='flex w-10 justify-center'>
          <UploadRing percent={item.upload.percent} />
        </span>
      )
    }
    if (!isOnlineHere(item)) return undefined
    const Icon = copiedId === item.id ? CheckIcon : CopyIcon
    return (
      <Button
        size='md'
        variant='ghost'
        iconOnly
        disabled={item.isDeleting}
        aria-label={`${t('send:share.copyCode')} ${item.label}`}
        icon={<Icon size={18} />}
        onClick={() => copyCode(item)}
      />
    )
  }

  const renderEmpty = () => {
    if (links.load === 'loading') return <LinksLoading />
    if (links.load === 'failed') return <LinksUnreachable onRetry={links.reload} />
    return <NoLinks onShare={onShare} />
  }

  if (items.length === 0) {
    return (
      <TransferCardFrame title={t('send:links.title')} description=''>
        {renderEmpty()}
      </TransferCardFrame>
    )
  }

  return (
    <TransferCardFrame title={t('send:links.title')} description=''>
      <div className='scroll-page -mt-3 h-full'>
        {hasEnded && (
          <div className='flex items-center justify-between gap-6 py-4'>
            <p className='m-0 text-[14px] leading-5 text-text-secondary'>
              {t('send:links.proEnded')}
            </p>
            <Button size='sm' variant='secondary' onClick={() => openPaywall()}>
              {t('settings:account.renew')}
            </Button>
          </div>
        )}
        {items.map((item) => (
          <LinkListRow
            key={item.id}
            item={item}
            actions={renderActions(item)}
            onDelete={() => ask(item)}
            onOpen={isOnlineHere(item) ? () => setOpenedId(item.id) : undefined}
          />
        ))}
      </div>
      <Modal
        open={opened !== undefined}
        title={opened?.label}
        subtitle={opened?.detail}
        closeLabel={t('common:actions.close')}
        onClose={() => setOpenedId(null)}
      >
        {opened && (
          <LinkCode
            topic={opened.id}
            expiresAt={opened.endsAt}
            isCodeCopied={copiedId === opened.id}
            isLinkCopied={copiedId === linkCopyId(opened.id)}
            onCopyCode={() => copyCode(opened)}
            onCopyLink={() => copyLink(opened)}
          />
        )}
      </Modal>
      {dialog}
    </TransferCardFrame>
  )
}
