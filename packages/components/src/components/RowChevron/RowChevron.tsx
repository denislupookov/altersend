import { html } from 'react-strict-dom'
import { ChevronRightIcon } from '../../icons'
import { useTheme } from '../../theme'
import { styles } from './styles'

export function RowChevron() {
  const { theme } = useTheme()

  return (
    <html.div style={styles.chevron}>
      <ChevronRightIcon size={16} color={theme.colors.colorTextMuted} />
    </html.div>
  )
}
