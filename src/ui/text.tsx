import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

import { bodyFamily, colors, type, type BodyWeight } from '@/theme';

/** Text colour by the surface it sits on. `warn` is the orange used for problems. */
export type Tone = 'ink' | 'soft' | 'onPlate' | 'onPlateSoft' | 'warn' | 'link';

const toneColor: Record<Tone, string> = {
  ink: colors.ink,
  soft: colors.inkSoft,
  onPlate: colors.onPlate,
  onPlateSoft: colors.onPlateSoft,
  warn: colors.accentText,
  link: colors.link,
};

interface BaseTextProps extends Omit<TextProps, 'style'> {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}

export interface HeadingProps extends BaseTextProps {
  /** Use on a white plate. */
  onPlate?: boolean;
}

/** Screen title. One per screen. */
export function H1({ children, onPlate, style, ...rest }: HeadingProps) {
  return (
    <Text accessibilityRole="header" aria-level={1} {...rest} style={[type.h1, onPlate && styles.onPlate, style]}>
      {children}
    </Text>
  );
}

export interface H2Props extends HeadingProps {
  /** Style for the box round the words (margins, flex). */
  boxStyle?: StyleProp<ViewStyle>;
}

/** Section heading. */
export function H2({ children, onPlate, style, boxStyle, ...rest }: H2Props) {
  return (
    <View style={boxStyle}>
      <Text accessibilityRole="header" aria-level={2} {...rest} style={[type.h2, onPlate && styles.onPlate, style]}>
        {children}
      </Text>
    </View>
  );
}

export interface CopyProps extends BaseTextProps {
  tone?: Tone;
  weight?: BodyWeight;
  center?: boolean;
}

const copyStyle = (tone: Tone, weight: BodyWeight | undefined, center: boolean | undefined): TextStyle => ({
  color: toneColor[tone],
  ...(weight ? { fontFamily: bodyFamily(weight) } : null),
  ...(center ? { textAlign: 'center' } : null),
});

/** Body copy, 16px. Default tone is ink; use `tone="soft"` for the line under a title. */
export function Body({ children, tone = 'ink', weight, center, style, ...rest }: CopyProps) {
  return (
    <Text {...rest} style={[type.body, copyStyle(tone, weight, center), style]}>
      {children}
    </Text>
  );
}

/** Small copy, 14px. Default tone is ink-soft. */
export function Small({ children, tone = 'soft', weight, center, style, ...rest }: CopyProps) {
  return (
    <Text {...rest} style={[type.small, copyStyle(tone, weight, center), style]}>
      {children}
    </Text>
  );
}

/** A form control's own label (sentence case, 14px bold). Not a kicker. */
export function Label({ children, tone = 'soft', center, style, ...rest }: Omit<CopyProps, 'weight'>) {
  return (
    <Text {...rest} style={[type.label, copyStyle(tone, undefined, center), style]}>
      {children}
    </Text>
  );
}

/** Title line of a row in a list card (17px bold). */
export function RowTitle({ children, tone = 'ink', center, style, ...rest }: Omit<CopyProps, 'weight'>) {
  return (
    <Text {...rest} style={[type.rowTitle, copyStyle(tone, undefined, center), style]}>
      {children}
    </Text>
  );
}

/** Large dish or restaurant name on a white plate. */
export function CardTitle({ children, style, ...rest }: BaseTextProps) {
  return (
    <Text accessibilityRole="header" {...rest} style={[type.cardTitle, style]}>
      {children}
    </Text>
  );
}

export interface NoteProps {
  children: ReactNode;
  /** No box: for a line sitting directly on a white plate (text turns dark). */
  bare?: boolean;
  /** Announce changes to screen readers (for notes that update in place). */
  live?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Mom talking, in the dialogue box of a visual novel: her name on a slanted plate, her words in
 * the dark box under it. One per screen, two at most.
 */
export function Note({ children, bare, live, style }: NoteProps) {
  const text = (
    <Text style={[type.note, bare && styles.onPlate]} accessibilityLiveRegion={live ? 'polite' : undefined} aria-live={live ? 'polite' : undefined}>
      {children}
    </Text>
  );
  if (bare) return style ? <View style={style}>{text}</View> : text;
  return (
    <View style={style}>
      <View style={styles.speaker} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <View style={styles.speakerPlate} />
        <Text style={styles.speakerName}>Mom</Text>
      </View>
      <View style={styles.note}>{text}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  onPlate: { color: colors.onPlate },
  speaker: { alignSelf: 'flex-start', height: 28, paddingLeft: 16, paddingRight: 24, justifyContent: 'center', zIndex: 1, marginBottom: -8 },
  // Runs off the left edge and leans on the right, so only one side looks cut.
  speakerPlate: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 6, backgroundColor: colors.plate, transform: [{ skewX: '-14deg' }], borderLeftWidth: 5, borderLeftColor: colors.accent, marginLeft: 4 },
  speakerName: { ...type.figure, fontSize: 19, lineHeight: 22, color: colors.onPlate },
  note: { backgroundColor: colors.trough, paddingTop: 20, paddingBottom: 16, paddingHorizontal: 16 },
});
