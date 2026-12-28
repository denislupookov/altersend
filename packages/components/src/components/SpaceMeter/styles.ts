import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  wrap: {
    display: 'flex',
    flexDirection: 'column'
  },
  label: {
    margin: 0,
    paddingBottom: tokens.space3,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeLg,
    fontVariant: 'tabular-nums',
    lineHeight: '26px'
  },
  number: {
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSize2xl,
    fontWeight: tokens.fontWeightBold,
    letterSpacing: -0.4
  },
  track: {
    display: 'flex',
    flexDirection: 'row',
    gap: tokens.space05,
    height: 6,
    overflow: 'hidden',
    borderRadius: tokens.space1,
    backgroundColor: tokens.colorSurfacePrimary
  },
  part: {
    height: '100%',
    borderRadius: tokens.space1,
    backgroundColor: tokens.colorInfo
  },
  before: {
    opacity: 0.4
  },
  tight: {
    backgroundColor: tokens.colorWarning
  },
  width: (percent: number) => ({
    width: `${percent}%`
  }),
  note: {
    margin: 0,
    paddingTop: tokens.space25,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeMd,
    fontVariant: 'tabular-nums',
    lineHeight: '18px'
  }
})
