import { StyleSheet, View } from 'react-native'
import { formatSpace, PLAN_NAME, type LinkItem, type LinkRoomViewModel } from '@altersend/domain'
import { Button } from '@altersend/components'
import { TrashIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'
import { LinkListRow } from '@/src/links/LinkListRow'
import { SheetNote } from './SheetNote'
import { SizeRows } from './SizeRows'
import { SpaceCard } from './SpaceCard'

interface NoRoomProps {
  room: LinkRoomViewModel
  size: number
  items: LinkItem[]
  isMaxOnSale: boolean
  onDelete: (item: LinkItem) => void
}

export function NoRoom({ room, size, items, isMaxOnSale, onDelete }: NoRoomProps) {
  const { t } = useTranslation(['send'])

  if (room.kind === 'tooBig') {
    const { pro, max } = room.planSpace
    const plans =
      isMaxOnSale && pro && max
        ? [
            { name: PLAN_NAME.pro, space: pro },
            { name: PLAN_NAME.max, space: max }
          ]
        : [{ name: t('send:keepOnline.yourPlan'), space: formatSpace(room.space?.limit ?? 0) }]
    return (
      <>
        <SheetNote>{t('send:keepOnline.tooBigNote')}</SheetNote>
        <View style={styles.sizes}>
          <SizeRows size={size} plans={plans} />
        </View>
      </>
    )
  }

  const biggestFirst = [...items].sort((a, b) => b.size - a.size)

  return (
    <>
      <SheetNote>{t('send:keepOnline.fullNote')}</SheetNote>
      {room.space ? (
        <SpaceCard space={room.space} size={size} noteKey='send:keepOnline.filesNeed' />
      ) : null}
      <View style={styles.links}>
        {biggestFirst.map((item) => (
          <LinkListRow
            key={item.id}
            item={item}
            trailing={
              <Button
                size='md'
                variant='ghost'
                iconOnly
                loading={item.isDeleting}
                aria-label={`${t('send:links.deleteLink')} ${item.label}`}
                icon={<TrashIcon size={20} />}
                onClick={() => onDelete(item)}
              />
            }
          />
        ))}
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  sizes: { paddingTop: 24 },
  links: { paddingTop: 16 }
})
