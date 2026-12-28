import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  link: {
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeSm,
    fontWeight: tokens.fontWeightMedium,
    color: tokens.colorTextSecondary,
    cursor: 'pointer',
    textDecorationLine: 'underline',
    textDecorationColor: tokens.colorTextMuted,
    textUnderlineOffset: '4px',
    transitionProperty: 'color',
    transitionDuration: '150ms',
    transitionTimingFunction: 'ease',
    ':hover': {
      color: tokens.colorTextPrimary
    }
  },
  inline: {
    fontWeight: tokens.fontWeightMedium,
    color: tokens.colorTextPrimary,
    cursor: 'pointer',
    textDecorationLine: 'underline',
    textDecorationColor: tokens.colorTextMuted,
    textUnderlineOffset: '3px'
  },
  info: {
    color: tokens.colorInfo,
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    textDecorationColor: tokens.colorInfo
  },
  icon: {
    display: 'inline-flex',
    verticalAlign: 'middle',
    marginLeft: '3px'
  }
})
