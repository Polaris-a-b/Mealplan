import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, type } from '@/theme';

export type TagVariant = 'have' | 'buy';

export interface TagProps {
  /** Sentence case, e.g. "Have", "Buy 2", "Cooked", "Ate out". */
  label: string;
  /** have: green (Have, Cooked, Taken, Nothing to buy). buy: grey (Buy, Ate out, Open), so that orange is left for what you press. */
  variant: TagVariant;
  /** The normal state of a row: plain words, no box. The box is for the row that stands out. */
  quiet?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A small solid label at the end of a row. */
export function Tag({ label, variant, quiet, style }: TagProps) {
  const buy = variant === 'buy';
  if (quiet) {
    return (
      <View style={[styles.quiet, style]}>
        <Text numberOfLines={1} style={[type.caption, { color: colors.inkSoft }]}>
          {label}
        </Text>
      </View>
    );
  }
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
  quiet: { flexShrink: 0, paddingVertical: 4 },
  have: { backgroundColor: colors.goodWash },
  buy: { backgroundColor: colors.key },
});
