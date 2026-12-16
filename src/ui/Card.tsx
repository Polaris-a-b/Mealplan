import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { borders, colors, radii, shadows } from '@/theme';

import { externalLinkProps } from './href';
import { pressFx } from './press';

export type CardVariant = 'page' | 'stone' | 'ink';

export interface CardProps {
  children: ReactNode;
  /** page: the normal book page. stone: the large stone-deep card. ink: the one dark surface. */
  variant?: CardVariant;
  /** Draw a 1px divider between direct children (for lists of CardRow). */
  divided?: boolean;
  /** Inner padding. Default 0 for divided lists, 20 for stone and ink, 16 otherwise. */
  padding?: number;
  /** Vertical gap between children. */
  gap?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** A book page: 1.5px ink border, soft shadow. Never nest a Card inside a Card. */
export function Card({ children, variant = 'page', divided = false, padding, gap, style, accessibilityLabel }: CardProps) {
  const pad = padding ?? (divided ? 0 : variant === 'page' ? 16 : 20);
  const items = divided ? Children.toArray(children).filter(Boolean) : null;
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[styles.card, variant === 'stone' && styles.stone, variant === 'ink' && styles.ink, { padding: pad, gap }, style]}>
      {items
        ? items.map((child, i) => (
            <Fragment key={i}>
              {i > 0 ? <View style={styles.divider} /> : null}
              {child}
            </Fragment>
          ))
        : children}
    </View>
  );
}

export interface CardRowProps {
  children: ReactNode;
  /** Makes the whole row a button. */
  onPress?: () => void;
  /** A URL outside the app: the row becomes a real <a target="_blank"> on the web. */
  href?: string;
  /** 'link' for a row that goes to another screen. Default 'button' (always 'link' with href). */
  role?: 'button' | 'link';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Minimum row height. Default 48 (44 when not pressable is fine too). */
  minHeight?: number;
  /** Cross-axis alignment. Default 'center'. */
  align?: 'center' | 'flex-start';
  style?: StyleProp<ViewStyle>;
}

/** A row in a divided Card: children laid out in a line, 12px apart, padded 12 / 16. */
export function CardRow({ children, onPress, href, role = 'button', accessibilityLabel, accessibilityHint, minHeight = 48, align = 'center', style }: CardRowProps) {
  const base = [styles.row, { minHeight, alignItems: align }, style];
  if (!onPress && !href) {
    // With a label the row is read as one thing ("Mains, 2") instead of fragment by fragment.
    return (
      <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} style={base}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={href ? 'link' : role}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      {...externalLinkProps(href, onPress)}
      style={pressFx(base)}>
      {children}
    </Pressable>
  );
}

/** A 1px line in the card-divider colour, for use inside a padded Card. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.dividerInset, style]} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.page,
    borderRadius: radii.card,
    ...borders.card,
    ...shadows.card,
  },
  stone: { backgroundColor: colors.stoneDeep, borderRadius: radii.cardLarge },
  ink: { backgroundColor: colors.ink, borderRadius: radii.cardLarge },
  divider: { height: 1, backgroundColor: colors.line, marginHorizontal: 16 },
  dividerInset: { height: 1, backgroundColor: colors.line },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
});
