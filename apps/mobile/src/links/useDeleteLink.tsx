import { useState, type ReactNode } from 'react'
import type { LinkItem, LinksViewModel } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { ConfirmDialog } from '@/src/components'
import { useToast } from '@/src/components/Toast'

const TOAST_MS = 4000

interface DeleteLink {
  ask: (item: LinkItem) => void
  dialog: ReactNode
}

export function useDeleteLink(links: LinksViewModel, onConfirmed?: () => void): DeleteLink {
  const { t } = useTranslation(['send', 'common'])
  const toast = useToast()
  const [asked, setAsked] = useState<LinkItem | null>(null)

  const confirm = async () => {
    if (!asked) return
    setAsked(null)
    onConfirmed?.()
    if (await links.remove(asked)) return
    toast.show({ title: t('send:links.deleteFailed'), tone: 'error', durationMs: TOAST_MS })
  }

  const dialog = (
    <ConfirmDialog
      open={asked !== null}
      title={t('send:links.deleteTitle')}
      message={t('send:links.deleteBody')}
      confirmLabel={t('common:actions.delete')}
      cancelLabel={t('common:actions.cancel')}
      destructive
      onConfirm={confirm}
      onCancel={() => setAsked(null)}
    />
  )

  return { ask: setAsked, dialog }
}
