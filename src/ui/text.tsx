import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

import { bodyFamily, colors, radii, type, type BodyWeight } from '@/theme';

/** Text colour by the surface it sits on. `ember` is the deep ember used for warnings. */
export type Tone = 'ink' | 'soft' | 'onDark' | 'onDarkSoft' | 'ember' | 'link';

const toneColor: Record<Tone, string> = {
  ink: colors.ink,
  soft: colors.inkSoft,
  onDark: colors.onDark,
  onDarkSoft: colors.onDarkSoft,
  ember: colors.emberDeep,
  link: colors.stoneDeep,
};

interface BaseTextProps extends Omit<TextProps, 'style'> {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}

export interface HeadingProps extends BaseTextProps {
  /** Use on the stone-deep or ink surfaces. */
  onDark?: boolean;
}

/** Screen title. One per screen. */
export function H1({ children, onDark, style, ...rest }: HeadingProps) {
  return (
    <Text accessibilityRole="header" aria-level={1} {...rest} style={[type.h1, onDark && styles.onDark, style]}>
      {children}
    </Text>
  );
}

export interface H2Props extends HeadingProps {
  /** Style for the ruled box (margins, flex). */
  boxStyle?: StyleProp<ViewStyle>;
}

/**
 * Section heading, ruled like a book. In a column the rule spans the column; inside a row it
 * is as wide as the words (give `boxStyle={{ flex: 1 }}` to stretch it).
 */
export function H2({ children, onDark, style, boxStyle, ...rest }: H2Props) {
  return (
    <View style={[styles.h2Box, onDark && styles.h2BoxOnDark, boxStyle]}>
      <Text accessibilityRole="header" aria-level={2} {...rest} style={[type.h2, onDark && styles.onDark, style]}>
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

/** A form control's own label (sentence case, 14px bold, ink-soft). Not a kicker. */
export function Label({ children, tone = 'soft', center, style, ...rest }: Omit<CopyProps, 'weight'>) {
  return (
    <Text {...rest} style={[type.label, copyStyle(tone, undefined, center), style]}>
      {children}
    </Text>
  );
}

/** Title line of a row in a list card (16px, 800). */
export function RowTitle({ children, tone = 'ink', center, style, ...rest }: Omit<CopyProps, 'weight'>) {
  return (
    <Text {...rest} style={[type.rowTitle, copyStyle(tone, undefined, center), style]}>
      {children}
    </Text>
  );
}

/** Large dish or restaurant name on a stone-deep card (30px display). */
export function CardTitle({ children, style, ...rest }: BaseTextProps) {
  return (
    <Text accessibilityRole="header" {...rest} style={[type.cardTitle, style]}>
      {children}
    </Text>
  );
}

/** Small-caps text: figure captions and diagram labels. Write it in sentence case. */
export function SmallCaps({ children, tone = 'ink', center, style, ...rest }: Omit<CopyProps, 'weight'>) {
  return (
    <Text {...rest} style={[type.smallCaps, copyStyle(tone, undefined, center), style]}>
      {children}
    </Text>
  );
}

export interface NoteProps {
  children: ReactNode;
  /** No box: for a note sitting directly on a stone-deep or ink card (text turns light). */
  bare?: boolean;
  /** Announce changes to screen readers (for notes that update in place). */
  live?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The cook's margin note: her own voice, italic. One per screen, two at most. */
export function Note({ children, bare, live, style }: NoteProps) {
  const text = (
    <Text style={[type.note, bare && styles.onDark]} accessibilityLiveRegion={live ? 'polite' : undefined} aria-live={live ? 'polite' : undefined}>
      {children}
    </Text>
  );
  if (bare) return style ? <View style={style}>{text}</View> : text;
  return <View style={[styles.note, style]}>{text}</View>;
}

const styles = StyleSheet.create({
  onDark: { color: colors.onDark },
  h2Box: { paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.ink },
  h2BoxOnDark: { borderBottomColor: colors.onDarkSoft },
  note: {
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.note,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});
