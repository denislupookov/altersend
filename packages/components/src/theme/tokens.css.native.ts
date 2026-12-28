// AUTO-GENERATED — do not edit directly.
// Source: src/theme/tokens.json  |  Generator: scripts/generate-tokens.mjs
// Run `npm run generate-tokens` to update.

import { Platform } from 'react-native';
import { css } from 'react-strict-dom';

export interface NativeFontFamilyStack {
  fontFamilySans: string;
  fontFamilyDisplay: string;
  fontFamilyMono: string;
}

export const nativeFontFamilies = {
  "ios": {
    "fontFamilySans": "System",
    "fontFamilyDisplay": "System",
    "fontFamilyMono": "Menlo"
  },
  "android": {
    "fontFamilySans": "System",
    "fontFamilyDisplay": "System",
    "fontFamilyMono": "monospace"
  },
  "default": {
    "fontFamilySans": "System",
    "fontFamilyDisplay": "System",
    "fontFamilyMono": "monospace"
  }
} as Record<
  'ios' | 'android' | 'default',
  NativeFontFamilyStack
>;

const nativeFontFamily =
  Platform.select<NativeFontFamilyStack>(nativeFontFamilies) ?? nativeFontFamilies.default;

export const tokens = css.defineVars({
  colorBackground: '#16181d',
  colorBackgroundDeep: '#0f1116',
  colorBackgroundSubtle: '#21262f',
  colorSurfacePrimary: '#2b313c',
  colorSurfaceSecondary: '#323945',
  colorSurfaceTertiary: '#3a414e',
  colorSurfaceHover: '#434b58',
  colorSurfaceAccent: '#e7eaf0',
  colorTabIndicator: '#434b58',
  colorBorderPrimary: '#282d35',
  colorBorderStrong: '#3d4551',
  colorTextPrimary: '#e7eaf0',
  colorTextSecondary: '#c4ccd9',
  colorTextMuted: '#98a1b3',
  colorTextFaint: '#5e6678',
  colorAccent: '#e8ebf2',
  colorAccentHover: '#ffffff',
  colorAccentActive: '#d5dae3',
  colorOnAccent: '#0b0f17',
  colorControlKnob: '#e7eaf0',
  colorSuccess: '#8ab86d',
  colorSuccessSubtle: 'rgba(138, 184, 109, 0.12)',
  colorWarning: '#d4a04a',
  colorWarningSubtle: 'rgba(212, 160, 74, 0.12)',
  colorDanger: '#d77171',
  colorDangerSubtle: 'rgba(215, 113, 113, 0.12)',
  colorInfo: '#608aff',
  colorInfoSubtle: 'rgba(96, 138, 255, 0.12)',
  colorAccentSubtle: 'rgba(232, 235, 242, 0.08)',
  colorScrim: '#000000',
  colorShadow: 'rgba(0, 0, 0, 0.18)',
  colorHighlight: 'rgba(255, 255, 255, 0.22)',
  colorOverlaySelected: 'rgba(255, 255, 255, 0.06)',
  colorOverlayHover: 'rgba(255, 255, 255, 0.04)',
  colorFocusRing: '#aab2c2',
  space0: '0px',
  space05: '2px',
  space1: '4px',
  space15: '6px',
  space2: '8px',
  space25: '10px',
  space3: '12px',
  space35: '14px',
  space4: '16px',
  space45: '18px',
  space5: '20px',
  space6: '24px',
  space7: '28px',
  space8: '32px',
  space9: '36px',
  space10: '40px',
  space11: '44px',
  space12: '48px',
  space14: '56px',
  radiusXs: '6px',
  radiusSm: '8px',
  radiusMd: '10px',
  radiusLg: '12px',
  radiusXl: '14px',
  radius2xl: '16px',
  radiusControl: '12px',
  radiusFull: '999px',
  fontSizeXs: '11px',
  fontSizeSm: '12px',
  fontSizeMd: '13px',
  fontSizeBase: '14px',
  fontSizeLg: '15px',
  fontSizeXl: '18px',
  fontSize2xl: '20px',
  fontWeightRegular: "400",
  fontWeightMedium: "500",
  fontWeightSemibold: "600",
  fontWeightBold: "700",
  fontWeightTitle: "500",
  lineHeightTight: "1.2",
  lineHeightSnug: "1.35",
  lineHeightNormal: "1.4",
  lineHeightRelaxed: "1.5",
});

export const fontTokens = css.defineVars({
  fontFamilySans: nativeFontFamily.fontFamilySans,
  fontFamilyDisplay: nativeFontFamily.fontFamilyDisplay,
  fontFamilyMono: nativeFontFamily.fontFamilyMono,
});

export type Tokens = typeof tokens;
export type FontTokens = typeof fontTokens;
