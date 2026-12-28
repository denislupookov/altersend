import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  initials: {
    margin: 0,
    color: tokens.colorInfo,
    fontFamily: fontTokens.fontFamilyMono,
    fontSize: tokens.fontSizeSm,
    fontWeight: tokens.fontWeightSemibold
  }
})
