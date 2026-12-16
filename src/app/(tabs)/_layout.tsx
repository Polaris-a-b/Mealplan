import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';

import { TabBar } from '@/nav/TabBar';
import { useOnboarding, useUsageSync } from '@/state';
import { colors } from '@/theme';

export default function TabsLayout() {
  // Here and not in the root layout, so the potluck guest link never signs anyone in.
  useUsageSync();
  const { onboarded } = useOnboarding();
  // Decided once, when the tabs first open: a first launch goes to the welcome screens. Wiping
  // the data later (About) does not yank the person off the screen they are on.
  const [firstRun] = useState(() => !onboarded);
  if (firstRun && !onboarded) return <Redirect href="/welcome" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.parchment } }}>
      <Tabs.Screen name="index" options={{ title: 'Decide' }} />
      <Tabs.Screen name="fridge" options={{ title: 'Fridge' }} />
      <Tabs.Screen name="week" options={{ title: 'Week' }} />
      <Tabs.Screen name="you" options={{ title: 'You' }} />
    </Tabs>
  );
}
