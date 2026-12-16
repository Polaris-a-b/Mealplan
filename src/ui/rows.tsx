import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { CardRow } from './Card';
import { Icon } from './icons';
import { RowTitle, Small } from './text';

export interface NavRowProps {
  title: string;
  /** One short line under the title. */
  sub?: string;
  onPress: () => void;
  accessibilityHint?: string;
}

/** A row in a divided Card that goes to another screen: title, a line under it, a chevron. */
export function NavRow({ title, sub, onPress, accessibilityHint }: NavRowProps) {
  return (
    <CardRow role="link" onPress={onPress} accessibilityLabel={sub ? `${title}. ${sub}` : title} accessibilityHint={accessibilityHint}>
      <View style={styles.text}>
        <RowTitle>{title}</RowTitle>
        {sub ? <Small>{sub}</Small> : null}
      </View>
      <Icon name="forward" size={18} color={colors.inkSoft} />
    </CardRow>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, minWidth: 0, gap: 2 },
});
