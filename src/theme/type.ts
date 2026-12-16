/**
 * Text styles (the type scale from the design spec). Families come from fonts.ts only.
 * React Native line heights are absolute, so each is fontSize x the spec's ratio, rounded.
 * Nothing in the app is set under 13px.
 */
import type { TextStyle } from 'react-native';

import { fonts, fontTuning, type BodyWeight } from './fonts';
import { colors } from './tokens';

const lh = (size: number, ratio: number) => Math.round(size * ratio);

export const type = {
  /** Screen title. 32 / 1.1, display 800. */
  h1: { fontFamily: fonts.display.extraBold, fontSize: 32, lineHeight: lh(32, 1.1), color: colors.ink },
  /** Section heading. 21 / 1.2, display 700 (drawn with a rule under it by <H2>). */
  h2: { fontFamily: fonts.display.bold, fontSize: 21, lineHeight: lh(21, 1.2), color: colors.ink },
  /** Large dish or restaurant name on a coloured card. 30 / 1.08, display 800. */
  cardTitle: { fontFamily: fonts.display.extraBold, fontSize: 30, lineHeight: lh(30, 1.08), color: colors.onDark },
  /** The wordmark on the Decide tab. */
  wordmark: { fontFamily: fonts.display.extraBold, fontSize: 22, lineHeight: lh(22, 1.1), color: colors.ink },
  /** Body copy. 16 / 1.45. */
  body: { fontFamily: fonts.body.regular, fontSize: 16, lineHeight: lh(16, 1.45), color: colors.ink },
  /** Small copy. 14 / 1.4. */
  small: { fontFamily: fonts.body.regular, fontSize: 14, lineHeight: lh(14, 1.4), color: colors.inkSoft },
  /** A form field's own label. 14 / 1.4, 700, ink-soft. */
  label: { fontFamily: fonts.body.bold, fontSize: 14, lineHeight: lh(14, 1.4), color: colors.inkSoft },
  /** Row title inside a list card. 16 / 1.3, 800. */
  rowTitle: { fontFamily: fonts.body.extraBold, fontSize: 16, lineHeight: lh(16, 1.3), color: colors.ink },
  /** The cook's note. 19 / 1.3, italic. */
  note: { fontFamily: fonts.note.italic, fontSize: 19, lineHeight: lh(19, 1.3), color: colors.ink },
  /** Small caps: diagram labels, captions, stamped tags. 13 / 1.3. */
  smallCaps: {
    fontFamily: fonts.smallCaps.bold,
    fontSize: 13,
    lineHeight: lh(13, 1.3),
    letterSpacing: 13 * fontTuning.smallCapsTracking,
    color: colors.ink,
  },
  /** Primary button label. 19, 800. */
  buttonPrimary: { fontFamily: fonts.body.extraBold, fontSize: 19, lineHeight: lh(19, 1.2), color: colors.white },
  /** Secondary button label. 16, 800. */
  buttonSecondary: { fontFamily: fonts.body.extraBold, fontSize: 16, lineHeight: lh(16, 1.25), color: colors.ink },
  /** Chip label. 15, 700. */
  chip: { fontFamily: fonts.body.bold, fontSize: 15, lineHeight: lh(15, 1.3), color: colors.ink },
  /** Segment, back link, text link. 15, 800. */
  control: { fontFamily: fonts.body.extraBold, fontSize: 15, lineHeight: lh(15, 1.3), color: colors.ink },
  /** Tab label. 13, 700 (800 when current). */
  tab: { fontFamily: fonts.body.bold, fontSize: 13, lineHeight: lh(13, 1.3), color: colors.inkSoft },
  /** Text typed into an input. 16. */
  input: { fontFamily: fonts.body.regular, fontSize: 16, color: colors.ink },
} as const satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Family for a body weight, for one-off emphasis: `{ fontFamily: bodyFamily('bold') }`. */
export const bodyFamily = (weight: BodyWeight): string => fonts.body[weight];
