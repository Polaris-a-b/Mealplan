/**
 * Design tokens for the "Field Cookbook" look. These are the only colours the app may use.
 * Names follow the roles in the design spec.
 */
import type { ViewStyle } from 'react-native';

export const colors = {
  /** Screen ground. */
  parchment: '#EADFC2',
  /** Segmented-control track, quiet fills, number discs. */
  parchmentDeep: '#DCCDA6',
  /** Cards, inputs, tab bar, unselected chips. */
  page: '#F4ECD6',
  /** Dividers inside a card. */
  line: '#CBB88E',
  /** Input, chip and note borders. */
  lineStrong: '#8A7448',
  /** Primary text, card borders, drawings, and the one dark surface (Autopilot card). */
  ink: '#2A2420',
  /** Secondary text on parchment / page / parchment-deep. Never grey. */
  inkSoft: '#5B4E3E',
  /** The primary button only (white text), and the caret. Never as text on page or parchment. */
  ember: '#B84A14',
  /** "Buy" / "Ate out" tag text, warnings. */
  emberDeep: '#8F3A10',
  /** Active-tab pill, "Buy" / "Ate out" tag fill. */
  emberWash: '#F1D2B8',
  /** Selected chips, small strong fills. */
  stone: '#2E4640',
  /** Large coloured cards (pick card, top restaurant), link text, active tab. */
  stoneDeep: '#223430',
  /** Highlight with ink text, switch on, the lantern flame. */
  gold: '#E0A93A',
  /** The cook's note background. */
  goldSoft: '#F3E0A8',
  /** Positive accent with white text. */
  moss: '#5C7A3A',
  /** Tint behind moss-deep text ("Have", "Cooked" tags). */
  mossWash: '#DDE5C8',
  /** Text on moss-wash. */
  mossDeep: '#34491F',
  /** Primary text on stone, stone-deep and ink surfaces. */
  onDark: '#F4ECD6',
  /** Secondary text on stone, stone-deep and ink surfaces. */
  onDarkSoft: '#C9D3C4',
  /** Text on ember, moss. */
  white: '#FFFFFF',
  /** Focus ring only. */
  focus: '#2F5D8A',
  transparent: 'transparent',
} as const;

export type ColorName = keyof typeof colors;

export const radii = {
  card: 8,
  cardLarge: 10,
  button: 8,
  input: 6,
  chip: 8,
  track: 10,
  segment: 7,
  tag: 3,
  note: 4,
  tabPill: 6,
} as const;

/** Spacing scale used by the prototype screens. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  /** Horizontal padding of the content column. */
  screenX: 24,
  /** Top padding of the content column, under the double rule. */
  screenTop: 20,
  /** Bottom padding of the content column. */
  screenBottom: 24,
  /** Default vertical gap between blocks on a screen. */
  gap: 16,
} as const;

export const borders = {
  /** Book-page border for cards and buttons. */
  card: { borderWidth: 1.5, borderColor: colors.ink },
  /** Inputs, chips, notes, steppers. */
  control: { borderWidth: 1, borderColor: colors.lineStrong },
} as const satisfies Record<string, ViewStyle>;

/**
 * Shadows as style objects. `boxShadow` works on iOS, Android and web in this React Native
 * version, so one definition serves all platforms. Only cards and the primary button cast one.
 */
export const shadows = {
  card: { boxShadow: '0 1px 0 rgba(42,36,32,0.06), 0 10px 24px -14px rgba(60,45,20,0.35)' },
  primaryButton: { boxShadow: '0 8px 18px -8px rgba(143,58,16,0.5)' },
  none: {},
} as const satisfies Record<string, ViewStyle>;

export const layout = {
  /** Content column never grows wider than this; it is centred on wide web. */
  maxWidth: 430,
  /** Minimum touch target. */
  touch: 44,
  tabBarHeight: 76,
} as const;
