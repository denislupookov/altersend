import { formatFileSize, formatFreeSpace, getLinkSpace, type LinkSpace } from '@altersend/domain'
import { SpaceMeter } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { SheetCard } from '@/src/components'

interface SpaceCardProps {
  space: LinkSpace
  size: number
  isAdding?: boolean
  noteKey?: string
}

export function SpaceCard({
  space,
  size,
  isAdding = false,
  noteKey = 'send:keepOnline.filesTake'
}: SpaceCardProps) {
  const { t } = useTranslation(['send'])
  const added = isAdding ? size : 0
  const after = getLinkSpace({ used: space.used + added, limit: space.limit })
  const amount = formatFreeSpace(after.left)

  const label = () => {
    if (after.isFull) return t('send:keepOnline.spaceNone')
    return isAdding
      ? t('send:keepOnline.spaceFreeAfter', { size: amount })
      : t('send:keepOnline.spaceFree', { size: amount })
  }

  return (
    <SheetCard padded heading={t('send:keepOnline.yourSpace')}>
      <SpaceMeter
        label={label()}
        amount={amount}
        usedShare={space.share}
        addedShare={space.limit === 0 ? 0 : added / space.limit}
        tight={space.isAlmostFull}
        note={size > 0 ? t(noteKey, { size: formatFileSize(size) }) : undefined}
      />
    </SheetCard>
  )
}
