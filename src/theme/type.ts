/**
 * Text styles. Families come from fonts.ts only. React Native line heights are absolute, so each
 * is fontSize x a ratio, rounded. Nothing in the app is set under 13px.
 */
import type { TextStyle } from 'react-native';

import { fonts, type BodyWeight } from './fonts';
import { colors } from './tokens';

const lh = (size: number, ratio: number) => Math.round(size * ratio);

export const type = {
  /** Screen title. Capitals, narrow and heavy. */
  h1: { fontFamily: fonts.display.black, fontSize: 48, lineHeight: lh(48, 0.94), textTransform: 'uppercase', color: colors.ink },
  /** Section heading. */
  h2: { fontFamily: fonts.heading.extraBold, fontSize: 24, lineHeight: lh(24, 1.15), color: colors.ink },
  /** Dish or restaurant name on a plate. */
  cardTitle: { fontFamily: fonts.display.black, fontSize: 46, lineHeight: lh(46, 0.94), textTransform: 'uppercase', color: colors.onPlate },
  /** A word that fills a tile: Lunch, Dinner. */
  tile: { fontFamily: fonts.display.black, fontSize: 40, lineHeight: lh(40, 1), textTransform: 'uppercase', color: colors.ink },
  /** A number or a day set large in a list. */
  figure: { fontFamily: fonts.display.black, fontSize: 30, lineHeight: lh(30, 1), textTransform: 'uppercase', color: colors.ink },
  /** The wordmark. */
  wordmark: { fontFamily: fonts.display.black, fontSize: 26, lineHeight: lh(26, 1.1), color: colors.ink },
  body: { fontFamily: fonts.body.regular, fontSize: 16, lineHeight: lh(16, 1.45), color: colors.ink },
  small: { fontFamily: fonts.body.regular, fontSize: 14, lineHeight: lh(14, 1.4), color: colors.inkSoft },
  /** A form field's own label. */
  label: { fontFamily: fonts.body.bold, fontSize: 14, lineHeight: lh(14, 1.4), color: colors.inkSoft },
  /** Row title inside a list card. */
  rowTitle: { fontFamily: fonts.body.bold, fontSize: 17, lineHeight: lh(17, 1.25), color: colors.ink },
  /** What Mom says. */
  note: { fontFamily: fonts.body.medium, fontSize: 18, lineHeight: lh(18, 1.38), color: colors.ink },
  /** Labels on the drawing, tags. */
  caption: { fontFamily: fonts.body.bold, fontSize: 13, lineHeight: lh(13, 1.3), color: colors.ink },
  buttonPrimary: { fontFamily: fonts.body.extraBold, fontSize: 19, lineHeight: lh(19, 1.2), color: colors.onAccent },
  buttonSecondary: { fontFamily: fonts.body.bold, fontSize: 16, lineHeight: lh(16, 1.25), color: colors.ink },
  chip: { fontFamily: fonts.body.bold, fontSize: 15, lineHeight: lh(15, 1.3), color: colors.ink },
  /** Segment, back link, text link. */
  control: { fontFamily: fonts.body.bold, fontSize: 15, lineHeight: lh(15, 1.3), color: colors.ink },
  tab: { fontFamily: fonts.body.bold, fontSize: 13, lineHeight: lh(13, 1.3), color: colors.inkSoft },
  input: { fontFamily: fonts.body.medium, fontSize: 16, color: colors.ink },
} as const satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Family for a body weight, for one-off emphasis: `{ fontFamily: bodyFamily('bold') }`. */
export const bodyFamily = (weight: BodyWeight): string => fonts.body[weight];
