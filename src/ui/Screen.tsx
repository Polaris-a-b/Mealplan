import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

import { Scene } from './Scene';

export interface ScreenProps {
  children: ReactNode;
  /** Scroll the content. Default true. */
  scroll?: boolean;
  /** True for the four tab screens: the tab bar already covers the bottom safe area. */
  tab?: boolean;
  /** Vertical gap between direct children. Default 16. */
  gap?: number;
  /** Pinned under the content, above the bottom safe area (for a sticky primary button). */
  footer?: ReactNode;
  /** Extra style for the content column (padding is 20 / 20 / 28 by default). */
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Root of every route: the dark ground with the scene behind it, safe area, then a padded content
 * column that scrolls. On wide web the column is capped at 430px and centred.
 */
export function Screen({ children, scroll = true, tab = false, gap = spacing.gap, footer, contentStyle, testID }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = tab ? 0 : insets.bottom;
  const content = [styles.content, { gap, paddingBottom: spacing.screenBottom + (footer ? 0 : bottomInset) }, contentStyle];

  return (
    <View style={styles.ground} testID={testID}>
      <Scene />
      <KeyboardAvoidingView style={styles.column} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ height: insets.top }} />
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[content, styles.grow]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, content]}>{children}</View>
        )}
        {footer ? <View style={[styles.footer, { paddingBottom: spacing.md + bottomInset }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { flex: 1, backgroundColor: colors.ground, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  content: { paddingTop: spacing.screenTop, paddingHorizontal: spacing.screenX },
  footer: { paddingHorizontal: spacing.screenX, paddingTop: spacing.md, backgroundColor: colors.ground, borderTopWidth: 2, borderTopColor: colors.slab },
});
