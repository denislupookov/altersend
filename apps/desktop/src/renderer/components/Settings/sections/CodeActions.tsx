import { Button, RowActions } from '@altersend/components'
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from '@altersend/components/icons'
import { useTranslation } from '@altersend/locales'

interface CodeActionsProps {
  isShown: boolean
  isCopied: boolean
  onToggle: () => void
  onCopy: () => void
}

export function CodeActions({ isShown, isCopied, onToggle, onCopy }: CodeActionsProps) {
  const { t } = useTranslation(['settings', 'common'])
  const EyeState = isShown ? EyeOffIcon : EyeIcon
  const CopyState = isCopied ? CheckIcon : CopyIcon

  return (
    <RowActions>
      <Button
        size='md'
        variant='ghost'
        iconOnly
        aria-label={isShown ? t('settings:account.hide') : t('settings:account.reveal')}
        icon={<EyeState size={18} />}
        onClick={onToggle}
      />
      <Button
        size='md'
        variant='ghost'
        iconOnly
        aria-label={isCopied ? t('settings:account.copied') : t('common:actions.copy')}
        icon={<CopyState size={18} />}
        onClick={onCopy}
      />
    </RowActions>
  )
}
