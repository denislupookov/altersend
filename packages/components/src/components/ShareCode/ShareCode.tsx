import { html } from 'react-strict-dom'
import { usePressState } from '../../hooks/usePressState'
import { useTheme } from '../../theme'
import { CheckIcon, CopyIcon, LinkIcon } from '../../icons'
import { Button } from '../Button'
import { pressTransition } from '../Button/pressTransition'
import { Tooltip } from '../Tooltip'
import { styles } from './styles'

export interface ShareCodeProps {
  code: string
  copyLabel: string
  linkLabel: string
  copiedLabel: string
  isCodeCopied: boolean
  isLinkCopied: boolean
  hasTooltips?: boolean
  onCopyCode: () => void
  onLink: () => void
}

const ICON_SIZE = 18

export function ShareCode({
  code,
  copyLabel,
  linkLabel,
  copiedLabel,
  isCodeCopied,
  isLinkCopied,
  hasTooltips = false,
  onCopyCode,
  onLink
}: ShareCodeProps) {
  const { theme } = useTheme()
  const { isPressed, isHovered, pressHandlers } = usePressState()
  const CodeActionIcon = isCodeCopied ? CheckIcon : CopyIcon
  const LinkActionIcon = isLinkCopied ? CheckIcon : LinkIcon
  const codeAction = isCodeCopied ? copiedLabel : copyLabel
  const linkAction = isLinkCopied ? copiedLabel : linkLabel

  return (
    <html.div style={styles.row}>
      <html.div style={[styles.surface, styles.field]}>
        <html.div
          aria-label={copyLabel}
          onClick={onCopyCode}
          role='button'
          tabIndex={-1}
          style={styles.code}
        >
          <html.p style={styles.text}>{code}</html.p>
        </html.div>
        <Button
          aria-label={codeAction}
          icon={<CodeActionIcon size={ICON_SIZE} />}
          iconOnly
          onClick={onCopyCode}
          size='md'
          tooltip={hasTooltips ? codeAction : undefined}
          variant='ghost'
        />
      </html.div>
      <html.button
        {...pressHandlers}
        aria-label={linkAction}
        onClick={onLink}
        style={[styles.surface, styles.link, pressTransition, isPressed && styles.pressed]}
        type='button'
      >
        <LinkActionIcon size={ICON_SIZE} color={theme.colors.colorTextSecondary} />
        {hasTooltips ? (
          <Tooltip label={linkAction} side='left' visible={isHovered && !isPressed} />
        ) : null}
      </html.button>
    </html.div>
  )
}
