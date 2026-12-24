import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, spacing } from '@/theme';

import { externalLinkProps } from './href';
import { pressFx } from './press';
import { PlateShade } from './Scene';

export type CardVariant = 'slab' | 'plate';

export interface CardProps {
  children: ReactNode;
  /** slab: the normal dark block. plate: the white one, for the one thing that matters most. */
  variant?: CardVariant;
  /** Each direct child is its own block, 3px apart (for lists of CardRow). */
  divided?: boolean;
  /** Inner padding. Default 0 for divided lists, 20 for a plate, 16 otherwise. */
  padding?: number;
  /** Vertical gap between children. */
  gap?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** A flat block. Never nest a Card inside a Card. */
export function Card({ children, variant = 'slab', divided = false, padding, gap, style, accessibilityLabel }: CardProps) {
  const pad = padding ?? (divided ? 0 : variant === 'slab' ? 16 : 20);
  const items = divided ? Children.toArray(children).filter(Boolean) : null;
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[divided ? styles.list : styles.card, variant === 'plate' && styles.plate, { padding: pad }, divided ? null : { gap }, style]}>
      {variant === 'plate' ? <PlateShade /> : null}
      {items
        ? items.map((child, i) => (
            <View key={i} style={styles.block}>
              {child}
            </View>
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

/** A line across a padded Card. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.dividerInset, style]} />;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.slab },
  list: { gap: spacing.seam },
  block: { backgroundColor: colors.slab },
  plate: { backgroundColor: colors.plate, overflow: 'hidden' },
  dividerInset: { height: 2, backgroundColor: colors.line },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
});
