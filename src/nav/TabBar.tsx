import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, layout, type } from '@/theme';
import { Icon, type IconName } from '@/ui';

/** Route file name in src/app/(tabs) -> label and icon. Order follows the layout's screens. */
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Decide', icon: 'decide' },
  fridge: { label: 'Fridge', icon: 'fridge' },
  week: { label: 'Week', icon: 'week' },
  you: { label: 'You', icon: 'you' },
};

/**
 * The tab bar, drawn the same on iOS, Android and web: four blocks on black, the current one a
 * white plate with an orange edge.
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={styles.ground}>
      <View accessibilityRole="tablist" accessibilityLabel="Tabs" style={[styles.bar, { height: layout.tabBarHeight + insets.bottom, paddingBottom: insets.bottom }]}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const color = focused ? colors.onPlate : colors.inkSoft;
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
              aria-selected={focused}
              aria-current={focused ? 'page' : undefined}
              onPress={onPress}
              style={[styles.tab, focused ? styles.tabOn : null]}>
              <Icon name={tab.icon} color={color} />
              <Text style={[type.tab, { color }, focused ? { fontFamily: fonts.body.extraBold } : null]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { backgroundColor: colors.trough, alignItems: 'center' },
  bar: { width: '100%', maxWidth: layout.maxWidth, flexDirection: 'row', backgroundColor: colors.trough },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: layout.touch, borderTopWidth: 4, borderTopColor: colors.trough },
  tabOn: { backgroundColor: colors.chosen, borderTopColor: colors.accent },
});
