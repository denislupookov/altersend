import type { TierSpace } from '../account/core'
import { useSubscriptionStore } from '../account/runtime/store'
import { formatFileSize } from '../format'
import type { Translate } from '../i18n'
import {
  formatFreeSpace,
  formatSpace,
  getLinkSpace,
  getRoom,
  type LinkSpace,
  type Room
} from './linkSpace'
import { useLinksStore } from './linksStore'
import { useAccountRefresh } from './useAccountRefresh'
import { usePlanSpace } from './usePlanSpace'

export interface LinkRoomViewModel {
  kind: Room
  space: LinkSpace | null
  planSpace: TierSpace
  fitsBiggerPlan: boolean
  title: string
  message: string
  shortage: string | null
}

export function useLinkRoom(t: Translate, size: number): LinkRoomViewModel {
  const account = useLinksStore((s) => s.account)
  const biggestLimit = useLinksStore((s) => s.planSpace?.max ?? 0)
  const planSpace = usePlanSpace()
  const isPro = useSubscriptionStore((s) => s.active)

  useAccountRefresh()

  const space = account ? getLinkSpace(account) : null
  const kind = isPro ? getRoom(size, account) : 'fits'
  const need = formatFileSize(size)
  const free = formatFreeSpace(space?.left ?? 0)

  const text: Record<Room, { title: string; message: string }> = {
    fits: { title: t('send:keepOnline.title'), message: t('send:keepOnline.offHint') },
    full: {
      title: t('send:keepOnline.fullTitle'),
      message: t('send:keepOnline.fullBody', { need, free })
    },
    tooBig: {
      title: t('send:keepOnline.tooBigTitle'),
      message: t('send:keepOnline.tooBigBody', {
        size: need,
        limit: formatSpace(space?.limit ?? 0)
      })
    }
  }

  return {
    kind,
    space,
    planSpace,
    fitsBiggerPlan: kind !== 'fits' && size + (space?.used ?? 0) <= biggestLimit,
    ...text[kind],
    shortage: kind === 'fits' ? null : t('send:keepOnline.needs', { size: need, free })
  }
}
