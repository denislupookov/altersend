import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  wrap: {
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: {
    margin: 0,
    paddingTop: tokens.space4,
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeXl,
    fontWeight: tokens.fontWeightTitle,
    letterSpacing: -0.2,
    lineHeight: '24px',
    textAlign: 'center'
  },
  titleMd: {
    fontSize: tokens.fontSize2xl,
    lineHeight: '26px'
  },
  description: {
    margin: 0,
    maxWidth: 520,
    paddingTop: tokens.space15,
    paddingBottom: tokens.space5,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeBase,
    lineHeight: '20px',
    textAlign: 'center'
  },
  descriptionMd: {
    maxWidth: 340
  }
})
