import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, type } from '@/theme';

export type TagVariant = 'have' | 'buy';

export interface TagProps {
  /** Sentence case, e.g. "Have", "Buy 2", "Cooked", "Ate out". */
  label: string;
  /** have: green (Have, Cooked, Taken, Nothing to buy). buy: grey (Buy, Ate out, Open), so that orange is left for what you press. */
  variant: TagVariant;
  style?: StyleProp<ViewStyle>;
}

/** A small solid label at the end of a row. */
export function Tag({ label, variant, style }: TagProps) {
  const buy = variant === 'buy';
  return (
    <View style={[styles.tag, buy ? styles.buy : styles.have, style]}>
      <Text numberOfLines={1} style={[type.caption, { color: buy ? colors.ink : colors.good }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexShrink: 0, paddingVertical: 4, paddingHorizontal: 8 },
  have: { backgroundColor: colors.goodWash },
  buy: { backgroundColor: colors.key },
});
