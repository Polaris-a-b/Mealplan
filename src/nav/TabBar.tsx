import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, layout, radii, type } from '@/theme';
import { Icon, type IconName } from '@/ui';

/** Route file name in src/app/(tabs) -> label and icon. Order follows the layout's screens. */
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Decide', icon: 'decide' },
  fridge: { label: 'Fridge', icon: 'fridge' },
  week: { label: 'Week', icon: 'week' },
  you: { label: 'You', icon: 'you' },
};

/**
 * The spec's tab bar, drawn the same on iOS, Android and web: a page-coloured bar with an ink
 * rule on top; the current tab is stone-deep, heavier, with an ember-wash pill behind its icon.
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={styles.ground}>
      <View accessibilityRole="tablist" accessibilityLabel="Tabs" style={[styles.bar, { height: layout.tabBarHeight + insets.bottom, paddingBottom: insets.bottom }]}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const color = focused ? colors.stoneDeep : colors.inkSoft;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: focused }}
              aria-current={focused ? 'page' : undefined}
              onPress={onPress}
              style={styles.tab}>
              <View style={[styles.pill, focused ? styles.pillOn : null]}>
                <Icon name={tab.icon} color={color} strokeWidth={2} />
              </View>
              <Text style={[type.tab, { color }, focused ? { fontFamily: fonts.body.extraBold } : null]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { backgroundColor: colors.parchment, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: layout.maxWidth,
    flexDirection: 'row',
    backgroundColor: colors.page,
    borderTopWidth: 1.5,
    borderTopColor: colors.ink,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: layout.touch },
  pill: { width: 52, height: 30, borderRadius: radii.tabPill, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: colors.emberWash },
});
