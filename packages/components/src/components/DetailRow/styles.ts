import { css } from 'react-strict-dom'
import { fontTokens, tokens } from '../../theme/tokens.css'

export const styles = css.create({
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space3,
    width: '100%',
    minHeight: 62,
    paddingBlock: tokens.space2,
    boxSizing: 'border-box',
    textAlign: 'left',
    outlineStyle: 'none'
  },
  pressable: {
    cursor: 'pointer',
    borderRadius: tokens.radiusLg,
    ':focus-visible': {
      boxShadow: `inset 0 0 0 2px ${tokens.colorFocusRing}`
    }
  },
  pressed: {
    opacity: 0.6
  },
  icon: {
    width: tokens.space9,
    height: tokens.space9,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radiusMd,
    backgroundColor: tokens.colorSurfacePrimary
  },
  iconInfo: {
    backgroundColor: tokens.colorInfoSubtle
  },
  iconPlain: {
    backgroundColor: 'transparent'
  },
  text: {
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column'
  },
  line: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space3,
    minWidth: 0
  },
  labelRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: tokens.space2,
    minWidth: 0
  },
  label: {
    margin: 0,
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineClamp: 1,
    color: tokens.colorTextPrimary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: 16,
    fontWeight: tokens.fontWeightMedium,
    lineHeight: '21px'
  },
  detail: {
    margin: 0,
    minWidth: 0,
    flexShrink: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineClamp: 2,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeMd,
    fontVariant: 'tabular-nums',
    lineHeight: '18px'
  },
  detailMuted: {
    color: tokens.colorTextMuted
  },
  detailSuccess: {
    color: tokens.colorSuccess
  },
  detailDanger: {
    color: tokens.colorDanger
  },
  detailInfo: {
    color: tokens.colorInfo
  },
  detailWarning: {
    color: tokens.colorWarning
  },
  status: {
    margin: 0,
    flexShrink: 0,
    color: tokens.colorTextSecondary,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeMd,
    fontVariant: 'tabular-nums',
    fontWeight: tokens.fontWeightMedium,
    lineHeight: '21px'
  },
  statusDetail: {
    margin: 0,
    flexShrink: 0,
    color: tokens.colorTextMuted,
    fontFamily: fontTokens.fontFamilySans,
    fontSize: tokens.fontSizeMd,
    fontVariant: 'tabular-nums',
    lineHeight: '18px',
    whiteSpace: 'nowrap'
  },
  track: {
    height: 3,
    marginTop: tokens.space15,
    overflow: 'hidden',
    borderRadius: tokens.radiusFull,
    backgroundColor: tokens.colorSurfacePrimary
  },
  bar: {
    height: '100%',
    borderRadius: tokens.radiusFull,
    backgroundColor: tokens.colorInfo
  },
  barWidth: (percent: number) => ({
    width: `${percent}%`
  }),
  trailing: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space1
  }
})
