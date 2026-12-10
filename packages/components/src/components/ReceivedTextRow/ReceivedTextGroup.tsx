import { useCopiedFlag, type ReceiveTextOffer, type Translate } from '@altersend/domain'
import { Button } from '../Button'
import { RowGroup } from '../RowGroup'
import { ReceivedTextRow } from './ReceivedTextRow'

interface ReceivedTextGroupProps {
  texts: readonly ReceiveTextOffer[]
  t: Translate
  writeText: (content: string) => Promise<void | boolean>
  onOpenLink: (url: string) => void
}

export function ReceivedTextGroup({ texts, t, writeText, onOpenLink }: ReceivedTextGroupProps) {
  const { copiedId, flashCopied } = useCopiedFlag()
  if (texts.length === 0) return null

  const copy = async (key: string, content: string) => {
    try {
      if ((await writeText(content)) !== false) flashCopied(key)
    } catch (err) {
      console.warn('Failed to copy received text', err)
    }
  }

  const title = t('common:files.text')
  const copiedLabel = t('common:actions.copied')
  return (
    <RowGroup
      title={title}
      action={
        texts.length > 1 && (
          <Button
            size='sm'
            variant={copiedId === 'all' ? 'success' : 'ghost'}
            onClick={() => copy('all', texts.map((offer) => offer.content).join('\n\n'))}
          >
            {copiedId === 'all' ? copiedLabel : t('common:actions.copyAllTexts')}
          </Button>
        )
      }
    >
      {texts.map((offer, index) => (
        <ReceivedTextRow
          key={offer.id}
          content={offer.content}
          isFirst={index === 0}
          copied={copiedId === `text:${offer.id}`}
          subtitleLabel={title}
          copyLabel={t('common:actions.copyText')}
          copiedLabel={copiedLabel}
          showMoreLabel={t('common:actions.showMore')}
          showLessLabel={t('common:actions.showLess')}
          onCopy={() => copy(`text:${offer.id}`, offer.content)}
          onOpenLink={onOpenLink}
        />
      ))}
    </RowGroup>
  )
}
