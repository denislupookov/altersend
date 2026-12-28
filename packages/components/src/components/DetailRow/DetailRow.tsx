import type { ReactNode } from 'react'
import { html } from 'react-strict-dom'
import { onPressKey } from '../../hooks/pressKey'
import { usePressState } from '../../hooks/usePressState'
import { styles } from './styles'

type DetailTone = 'muted' | 'success' | 'danger' | 'info' | 'warning'

export interface DetailRowProps {
  icon: ReactNode
  tone?: 'default' | 'info' | 'plain'
  label: string
  labelAccessory?: ReactNode
  detail?: string
  detailTone?: DetailTone
  status?: { label: string; detail?: string }
  progressPercent?: number
  trailing?: ReactNode
  onPress?: () => void
}

const iconToneStyle = {
  default: null,
  info: styles.iconInfo,
  plain: styles.iconPlain
}

const detailToneStyle = {
  muted: styles.detailMuted,
  success: styles.detailSuccess,
  danger: styles.detailDanger,
  info: styles.detailInfo,
  warning: styles.detailWarning
}

export function DetailRow({
  icon,
  tone = 'default',
  label,
  labelAccessory,
  detail,
  detailTone = 'muted',
  status,
  progressPercent,
  trailing,
  onPress
}: DetailRowProps) {
  const { isPressed, pressHandlers } = usePressState()

  return (
    <html.div
      {...(onPress ? pressHandlers : {})}
      onClick={onPress}
      onKeyDown={onPressKey(onPress)}
      role={onPress ? 'button' : undefined}
      tabIndex={onPress ? 0 : undefined}
      style={[styles.row, onPress && styles.pressable, isPressed && onPress && styles.pressed]}
    >
      <html.div style={[styles.icon, iconToneStyle[tone]]}>{icon}</html.div>
      <html.div style={styles.text}>
        <html.div style={styles.line}>
          <html.div style={styles.labelRow}>
            <html.p style={styles.label}>{label}</html.p>
            {labelAccessory}
          </html.div>
          {status ? <html.p style={styles.status}>{status.label}</html.p> : null}
        </html.div>
        {detail ? (
          <html.div style={styles.line}>
            <html.p style={[styles.detail, detailToneStyle[detailTone]]}>{detail}</html.p>
            {status?.detail ? <html.p style={styles.statusDetail}>{status.detail}</html.p> : null}
          </html.div>
        ) : null}
        {progressPercent !== undefined ? (
          <html.div style={styles.track}>
            <html.div style={[styles.bar, styles.barWidth(progressPercent)]} />
          </html.div>
        ) : null}
      </html.div>
      {trailing ? <html.div style={styles.trailing}>{trailing}</html.div> : null}
    </html.div>
  )
}
