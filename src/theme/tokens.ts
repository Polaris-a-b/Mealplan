/**
 * Design tokens for the "Operations Kitchen" look: charcoal slabs, white plates for what matters,
 * and one orange. These are the only colours the app may use.
 */
import type { ViewStyle } from 'react-native';

export const colors = {
  /** Screen ground. */
  ground: '#15181B',
  /** Sunk in: inputs, Mom's dialogue box, the tab bar. */
  trough: '#0B0D0F',
  /** Cards and list rows. */
  slab: '#22272C',
  /** Things you can press that are not the main action: chips, secondary buttons. */
  key: '#343B42',
  /** Thin lines inside a card. */
  line: '#3B434A',
  /** The floor of an input. */
  lineStrong: '#6B757E',
  /** Primary text on ground, slab, key and trough. */
  ink: '#F2F4F5',
  /** Secondary text on the same surfaces. */
  inkSoft: '#AEB7BF',
  /** The main action, one per screen; a switch or slider's value; and the thin edge that marks what is current. */
  accent: '#FF7A1F',
  /** The darker plate at the end of the main button. */
  accentDeep: '#DB5F0A',
  /** Orange as text on dark: warnings, "Buy". */
  accentText: '#FF9A57',
  /** Text on accent. */
  onAccent: '#1A0E04',
  /** The white plate: the pick, the top restaurant, Autopilot. */
  plate: '#EEF0F1',
  /** The shade that falls across a plate. */
  plateShade: '#DFE3E5',
  /** Text on a plate or on anything chosen. */
  onPlate: '#14171A',
  onPlateSoft: '#4B545C',
  /** A chosen chip, segment or tab. */
  chosen: '#EEF0F1',
  /** Text links. */
  link: '#F2F4F5',
  /** "Have", "Cooked", "Taken". */
  good: '#8AD6A6',
  goodWash: '#173426',
  /** Food in the drawing. */
  yolk: '#FFC531',
  broth: '#FFB27A',
  leaf: '#5FB37F',
  /** Focus ring only. */
  focus: '#7CC7FF',
  transparent: 'transparent',
} as const;

export type ColorName = keyof typeof colors;

/** Everything is square. The keys stay so a softer look only has to change numbers here. */
export const radii = { card: 0, button: 0, input: 0, chip: 0, segment: 0, tag: 0 } as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  /** Horizontal padding of the content column. */
  screenX: 20,
  screenTop: 20,
  screenBottom: 28,
  /** Default vertical gap between blocks on a screen. */
  gap: 16,
  /** The gap between blocks that belong together: rows of a list, segments, tiles. */
  seam: 3,
} as const;

export const borders = {
  /** Inputs: no box, a floor. */
  control: { borderBottomWidth: 2, borderBottomColor: colors.lineStrong },
} as const satisfies Record<string, ViewStyle>;

export const layout = {
  /** Content column never grows wider than this; it is centred on wide web. */
  maxWidth: 430,
  /** Minimum touch target. */
  touch: 44,
  tabBarHeight: 68,
} as const;
