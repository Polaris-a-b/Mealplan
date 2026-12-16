import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, type } from '@/theme';

export type TagVariant = 'have' | 'buy';

export interface TagProps {
  /** Sentence case; the font draws the small caps. e.g. "Have", "Buy 2", "Cooked", "Ate out". */
  label: string;
  /** have: moss (Have, Cooked, Taken, Nothing to buy). buy: ember (Buy, Ate out, Open). */
  variant: TagVariant;
  style?: StyleProp<ViewStyle>;
}

/** The stamped tag. */
export function Tag({ label, variant, style }: TagProps) {
  const buy = variant === 'buy';
  return (
    <View style={[styles.tag, buy ? styles.buy : styles.have, style]}>
      <Text numberOfLines={1} style={[type.smallCaps, { color: buy ? colors.emberDeep : colors.mossDeep }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexShrink: 0, paddingVertical: 1, paddingHorizontal: 7, borderRadius: radii.tag, borderWidth: 1.5 },
  have: { backgroundColor: colors.mossWash, borderColor: colors.mossDeep },
  buy: { backgroundColor: colors.emberWash, borderColor: colors.emberDeep },
});
