import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  wrap: {
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: tokens.space10
  },
  percent: {
    margin: 0,
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: 36,
    fontVariant: 'tabular-nums',
    fontWeight: tokens.fontWeightBold,
    letterSpacing: -0.8,
    lineHeight: '44px'
  },
  title: {
    margin: 0,
    paddingTop: tokens.space6,
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: 17,
    fontVariant: 'tabular-nums',
    fontWeight: tokens.fontWeightTitle,
    lineHeight: '22px',
    textAlign: 'center'
  },
  note: {
    margin: 0,
    paddingTop: tokens.space1,
    color: tokens.colorTextSecondary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeLg,
    lineHeight: '21px',
    textAlign: 'center'
  }
})
