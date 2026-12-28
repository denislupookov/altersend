import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space2,
    width: '100%'
  },
  surface: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    height: tokens.space12,
    boxSizing: 'border-box',
    borderRadius: tokens.radiusLg,
    backgroundColor: {
      default: tokens.colorBackgroundSubtle,
      ':hover': tokens.colorSurfacePrimary
    }
  },
  field: {
    gap: tokens.space25,
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    paddingRight: tokens.space15
  },
  code: {
    minWidth: 0,
    height: '100%',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingLeft: tokens.space4,
    outlineStyle: 'none',
    cursor: 'pointer'
  },
  text: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineClamp: 1,
    color: tokens.colorTextSecondary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeBase,
    lineHeight: '20px'
  },
  link: {
    position: 'relative',
    width: tokens.space12,
    flexShrink: 0,
    justifyContent: 'center',
    padding: 0,
    borderWidth: 0,
    cursor: 'pointer',
    transform: 'scale(1)'
  },
  pressed: {
    transform: 'scale(0.97)'
  }
})
