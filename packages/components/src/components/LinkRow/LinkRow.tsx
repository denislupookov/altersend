import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { CheckIcon, ChevronRightIcon, CloseIcon } from '../../icons'
import { onPressKey } from '../../hooks/pressKey'
import { usePressState } from '../../hooks/usePressState'
import { fileTypeColors, useTheme } from '../../theme'
import { FileKindIcon, getFileKind } from './fileKinds'
import { styles } from './styles'
import { formatFileSize } from '@altersend/domain'

export type LinkRowStatusTone = 'muted' | 'active' | 'success'
export type LinkRowProgressState = 'waiting' | 'uploading' | 'completed'

export interface LinkRowStatus {
  label: string
  tone?: LinkRowStatusTone
  detail?: string
}

interface LinkRowBaseProps {
  icon?: ReactNode
  iconBackground?: string
  label: string
  labelNode?: ReactNode
  labelAccessory?: ReactNode
  labelFontFamily?: string
  size?: number
  subtitle?: string
  subtitleTone?: 'muted' | 'faint' | 'success' | 'danger' | 'info' | 'warning'
  subtitleWrap?: boolean
  description?: string
  isActive?: boolean
  selected?: boolean
  isFirst?: boolean
  trailing?: ReactNode
  onPress?: () => void
  isLast?: boolean
  file?: boolean
  compact?: boolean
  bare?: boolean
  standalone?: boolean
  alignTop?: boolean
  disabled?: boolean
  muted?: boolean
  status?: LinkRowStatus
  progress?: LinkRowProgressState
  progressPercent?: number
}

export type LinkRowProps =
  | (LinkRowBaseProps & {
      onRemove: () => void
      removeLabel: string
    })
  | (LinkRowBaseProps & {
      onRemove?: undefined
      removeLabel?: undefined
    })

export interface LinkCardProps {
  children: ReactNode
}

const subtitleToneStyle = {
  muted: styles.subtitleMuted,
  faint: styles.subtitleFaint,
  success: styles.subtitleSuccess,
  danger: styles.subtitleDanger,
  info: styles.subtitleInfo,
  warning: styles.subtitleWarning
} as const

const statusToneStyle = {
  muted: styles.statusMuted,
  active: styles.statusActive,
  success: styles.statusSuccess
} as const

const statusLabelToneStyle = {
  muted: styles.statusLabelMuted,
  active: styles.statusLabelActive,
  success: styles.statusLabelSuccess
} as const

const progressStateStyle = {
  waiting: styles.progressWaiting,
  uploading: styles.progressUploading,
  completed: styles.progressCompleted
} as const

export function LinkRow({
  icon,
  iconBackground,
  label,
  labelNode,
  labelAccessory,
  labelFontFamily,
  size,
  subtitle,
  subtitleTone = 'muted',
  subtitleWrap = false,
  description,
  isActive,
  selected,
  isFirst = false,
  trailing,
  onPress,
  isLast,
  file = false,
  compact = false,
  bare = false,
  standalone = false,
  alignTop = false,
  disabled = false,
  muted = false,
  status,
  progress,
  progressPercent,
  onRemove,
  removeLabel
}: LinkRowProps) {
  const { theme } = useTheme()
  const { isPressed, pressHandlers } = usePressState()
  const interactive = !!onPress && !disabled
  const dimmed = disabled || muted
  const kind = file ? getFileKind(label) : null
  const fileTone = kind ? fileTypeColors[kind] : null
  const renderIcon = (): ReactNode => {
    if (icon != null) return icon
    if (!kind) return null
    return (
      <FileKindIcon
        kind={kind}
        size={compact ? 16 : 20}
        color={dimmed ? theme.colors.colorTextMuted : fileTone?.fg}
      />
    )
  }

  const renderLabel = (): ReactNode => {
    if (labelNode) return labelNode
    const text = (
      <html.p
        style={[
          styles.label,
          dimmed && styles.labelDisabled,
          compact && styles.labelCompact,
          labelAccessory ? styles.labelShrink : null,
          labelFontFamily ? ({ fontFamily: labelFontFamily } as never) : null
        ]}
      >
        {label}
      </html.p>
    )
    if (!labelAccessory) return text
    return (
      <html.div style={styles.labelRow}>
        {text}
        {labelAccessory}
      </html.div>
    )
  }

  const resolveIconBoxBackground = (): string | undefined => {
    if (disabled) return theme.colors.colorBackgroundSubtle
    if (muted) return theme.colors.colorSurfacePrimary
    return iconBackground ?? fileTone?.bg
  }

  const resolveSubtitle = (): string | undefined => {
    if (subtitle != null) return subtitle
    if (description != null) return description
    if (typeof size === 'number') return formatFileSize(size)
    return undefined
  }

  const renderTrailing = (): ReactNode => {
    if (disabled) return null
    if (trailing !== undefined) return trailing
    if (onRemove) {
      return (
        <html.button
          aria-label={removeLabel}
          onClick={onRemove}
          style={[styles.removeButton, compact && styles.removeButtonCompact]}
          type='button'
        >
          <CloseIcon size={compact ? 14 : 16} />
        </html.button>
      )
    }
    if (onPress) return <ChevronRightIcon size={14} color={theme.colors.colorTextMuted} />
    return null
  }

  const iconNode = renderIcon()
  const iconBoxBackground = resolveIconBoxBackground()
  const rowSubtitle = resolveSubtitle()
  const trailingContent = renderTrailing()

  const clampedProgressPercent =
    typeof progressPercent === 'number' ? Math.max(0, Math.min(100, progressPercent)) : undefined

  const statusBadge = status ? (
    <html.div style={styles.statusGroup}>
      {status.tone === 'success' ? (
        <CheckIcon size={14} color={theme.colors.colorSuccess} />
      ) : (
        <html.div style={[styles.statusDot, statusToneStyle[status.tone ?? 'muted']]} />
      )}
      <html.p style={[styles.statusLabel, statusLabelToneStyle[status.tone ?? 'muted']]}>
        {status.label}
      </html.p>
    </html.div>
  ) : null

  return (
    <>
      <html.div
        {...(interactive ? pressHandlers : {})}
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : onPress}
        onKeyDown={onPressKey(disabled ? undefined : onPress)}
        role={onPress && !disabled ? 'button' : undefined}
        style={[
          styles.row,
          compact && styles.rowCompact,
          standalone && styles.rowStandalone,
          bare && styles.rowBare,
          bare && isFirst && styles.rowBareFirst,
          alignTop && styles.rowAlignTop,
          onPress && !disabled && styles.rowPressable,
          isActive && styles.rowActive,
          selected && styles.rowSelected,
          interactive &&
            isPressed &&
            ({ backgroundColor: theme.colors.colorSurfacePrimary } as never)
        ]}
        tabIndex={onPress && !disabled ? 0 : undefined}
      >
        {iconNode ? (
          <html.div
            style={[
              styles.iconBox,
              compact && styles.iconBoxCompact,
              standalone && styles.iconBoxStandalone,
              iconBoxBackground ? styles.iconBoxCustom(iconBoxBackground) : null
            ]}
          >
            {iconNode}
          </html.div>
        ) : null}
        <html.div style={styles.content}>
          <html.div style={styles.metaRow}>
            <html.div style={styles.text}>{renderLabel()}</html.div>

            {status?.detail ? statusBadge : null}
          </html.div>

          {rowSubtitle || status ? (
            <html.div style={styles.metaRow}>
              <html.div style={styles.text}>
                {rowSubtitle ? (
                  <html.p
                    style={[
                      styles.subtitle,
                      subtitleToneStyle[subtitleTone],
                      compact && styles.subtitleCompact,
                      subtitleWrap && styles.subtitleWrap
                    ]}
                  >
                    {rowSubtitle}
                  </html.p>
                ) : null}
              </html.div>
              {status?.detail ? (
                <html.p style={styles.statusDetail}>{status.detail}</html.p>
              ) : (
                statusBadge
              )}
            </html.div>
          ) : null}

          {clampedProgressPercent !== undefined ? (
            <html.div style={styles.progressTrack}>
              <html.div
                style={[styles.progressBar, styles.progressDynamic(clampedProgressPercent)]}
              />
            </html.div>
          ) : progress ? (
            <html.div style={styles.progressTrack}>
              <html.div style={[styles.progressBar, progressStateStyle[progress]]} />
            </html.div>
          ) : null}
        </html.div>
        {trailingContent ? <html.div style={styles.trailing}>{trailingContent}</html.div> : null}
      </html.div>
      {!isLast && !bare && !standalone ? (
        <html.div
          style={[
            styles.divider,
            styles.dividerInset((compact ? 10 : 16) + (iconNode ? 36 + 12 : 0))
          ]}
        />
      ) : null}
    </>
  )
}

export function LinkCard({ children }: LinkCardProps) {
  return <html.div style={styles.card}>{children}</html.div>
}
