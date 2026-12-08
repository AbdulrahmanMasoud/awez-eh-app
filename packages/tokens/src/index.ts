/**
 * The brand, once, for the website and the mobile app. `theme.css` carries the same values as
 * CSS variables for Tailwind; `tokens.test.ts` keeps the two equal.
 */
export const colors = {
  green: '#0B6B37',
  greenDark: '#08522A',
  greenLight: '#E8F4EC',
  /** Secondary text on the green header. */
  greenMist: '#D3EBDC',
  yellow: '#FFC93C',
  ink: '#14201A',
  muted: '#5C6B63',
  background: '#F5F7F4',
  card: '#FFFFFF',
  line: '#E3EAE5',
  orange: '#C2410C',
  orangeLight: '#FFF1EA',
  orangeDark: '#7C2D12',
  danger: '#B42318',
  dangerLight: '#FDECEC',
  success: '#1F9D55',
  blue: '#1F5FAD',
  blueLight: '#E7F0FB',
  gold: '#8A6100',
  goldLight: '#FFF6D6',
  purple: '#6941C6',
  purpleLight: '#F1ECFB',
} as const;

export type ColorName = keyof typeof colors;

/** Corner radii in pixels. */
export const radii = { sm: 10, md: 14, lg: 18, xl: 20, hero: 28, full: 999 } as const;

/** The spacing unit in pixels; layouts use multiples of it. */
export const spacingUnit = 4;

/** Font sizes in pixels with their line heights. */
export const typeScale = {
  xs: [12, 1.5],
  sm: [13, 1.55],
  base: [15, 1.55],
  md: [16, 1.5],
  lg: [18, 1.4],
  xl: [22, 1.3],
  '2xl': [26, 1.3],
} as const;

export const fontFamily = 'Readex Pro';

/** The smallest touch target, in pixels (CLAUDE.md, Design). */
export const minTouchTarget = 44;
