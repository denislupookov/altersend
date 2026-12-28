import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  wrap: {
    display: 'flex',
    flexDirection: 'column'
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: tokens.colorBorderPrimary,
    borderRadius: tokens.radius2xl,
    backgroundColor: tokens.colorBackgroundSubtle
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  ring: {
    flexShrink: 0,
    paddingBlock: tokens.space4,
    paddingLeft: tokens.space5,
    paddingRight: tokens.space2
  },
  ringColumn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: tokens.space6,
    paddingBottom: tokens.space5,
    paddingLeft: 0,
    paddingRight: 0
  },
  rows: {
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0
  },
  rowsColumn: {
    flexGrow: 0,
    flexBasis: 'auto',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorBorderPrimary
  },
  used: {
    margin: 0,
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: 16,
    fontVariant: 'tabular-nums',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: -0.3,
    lineHeight: '16px'
  },
  usedColumn: {
    fontSize: 21,
    lineHeight: '21px'
  },
  whole: {
    margin: 0,
    paddingTop: tokens.space15,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeSm,
    lineHeight: '16px'
  },
  wholeColumn: {
    paddingTop: tokens.space2,
    fontSize: tokens.fontSizeBase
  },
  note: {
    margin: 0,
    paddingInline: tokens.space4,
    paddingTop: tokens.space25,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeMd,
    lineHeight: '18px'
  }
})
