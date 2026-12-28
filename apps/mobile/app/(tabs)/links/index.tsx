import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCopiedFlag, useLinks, useSubscriptionStore, type LinkItem } from '@altersend/domain'
import { Button, RowActions, UploadRing } from '@altersend/components'
import { CheckIcon, CopyIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { copyJoinCode, copyWebLink } from '@/src/api/webLink'
import { Layout } from '@/src/components'
import { useToast } from '@/src/components/Toast'
import { LinkListRow } from '@/src/links/LinkListRow'
import { LinkSheet } from '@/src/links/LinkSheet'
import { LinksLoading } from '@/src/links/LinksLoading'
import { LinksUnreachable } from '@/src/links/LinksUnreachable'
import { NoLinks } from '@/src/links/NoLinks'
import { ProEndedLine } from '@/src/links/ProEndedLine'
import { ResumeButton } from '@/src/links/ResumeButton'
import { captureIn } from '@/src/sentry'

const linkCopyId = (id: string) => `link:${id}`

export default function LinksScreen() {
  const { t, i18n } = useTranslation(['send'])
  const toast = useToast()
  const router = useRouter()
  const { topic } = useLocalSearchParams<{ topic?: string }>()
  const links = useLinks(t, i18n.resolvedLanguage ?? i18n.language)
  const hasEnded = useSubscriptionStore((state) => state.hasEnded)
  const { copiedId, flashCopied } = useCopiedFlag()
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const { items } = links
  const opened = items.find(({ id }) => id === openedId) ?? null

  const open = (id: string) => {
    setOpenedId(id)
    setIsOpen(true)
  }

  useEffect(() => {
    if (!topic) return
    open(topic)
    router.setParams({ topic: undefined })
  }, [topic, router])

  const showCopied = (id: string, title: string) => {
    flashCopied(id)
    toast.show({ title })
  }

  const copyCode = ({ id, endsAt }: LinkItem) => {
    copyJoinCode(id, endsAt)
      .then(() => showCopied(id, t('send:share.codeCopied')))
      .catch(captureIn('copyJoinCode'))
  }

  const copyLink = ({ id, endsAt }: LinkItem) => {
    copyWebLink(id, endsAt)
      .then(() => showCopied(linkCopyId(id), t('send:links.copied')))
      .catch(captureIn('copyWebLink'))
  }

  const renderTrailing = (item: LinkItem) => {
    if (item.isElsewhere) return undefined
    if (item.upload?.phase === 'paused') {
      return <ResumeButton onPress={() => links.resume(item)} />
    }
    if (item.upload) {
      return (
        <View style={styles.ring}>
          <UploadRing percent={item.upload.percent} size={24} />
        </View>
      )
    }
    const Icon = copiedId === item.id ? CheckIcon : CopyIcon
    return (
      <RowActions>
        <Button
          size='md'
          variant='ghost'
          iconOnly
          disabled={item.isDeleting}
          aria-label={`${t('send:share.copyCode')} ${item.label}`}
          icon={<Icon size={18} />}
          onClick={() => copyCode(item)}
        />
      </RowActions>
    )
  }

  const renderEmpty = () => {
    if (links.load === 'loading') return <LinksLoading />
    if (links.load === 'failed') return <LinksUnreachable onRetry={links.reload} />
    return <NoLinks />
  }

  return (
    <Layout title={t('send:links.title')}>
      {items.length === 0 ? renderEmpty() : null}
      {items.length > 0 && hasEnded ? <ProEndedLine /> : null}
      {items.map((item) => (
        <LinkListRow
          key={item.id}
          item={item}
          trailing={renderTrailing(item)}
          onOpen={() => open(item.id)}
        />
      ))}
      <LinkSheet
        open={isOpen && opened !== null}
        item={opened}
        links={links}
        isCodeCopied={opened !== null && copiedId === opened.id}
        isLinkCopied={opened !== null && copiedId === linkCopyId(opened.id)}
        onCopyCode={copyCode}
        onCopyLink={copyLink}
        onClose={() => setIsOpen(false)}
      />
    </Layout>
  )
}

const styles = StyleSheet.create({
  ring: { width: 44, alignItems: 'center' }
})
