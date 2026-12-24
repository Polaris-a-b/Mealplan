import '@/global.css';

import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { StoreProvider, useHydrated } from '@/state';
import { colors, fontAssets, fonts } from '@/theme';
import { useWebKeys } from '@/ui';

// Hold the splash until the fonts and the saved state are in, so nothing jumps.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.ground,
    card: colors.slab,
    text: colors.ink,
    border: colors.trough,
    primary: colors.accent,
  },
  fonts: {
    regular: { fontFamily: fonts.body.regular, fontWeight: 'normal' },
    medium: { fontFamily: fonts.body.medium, fontWeight: 'normal' },
    bold: { fontFamily: fonts.body.bold, fontWeight: 'normal' },
    heavy: { fontFamily: fonts.body.extraBold, fontWeight: 'normal' },
  },
};

function Routes() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const hydrated = useHydrated();
  useWebKeys();
  // If a font file fails, carry on with system fonts instead of a stuck splash.
  const ready = (fontsLoaded || fontError != null) && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
      <Stack.Screen name="(tabs)" options={{ title: "Mom's Kitchen" }} />
      <Stack.Screen name="dish" options={{ title: 'The pick' }} />
      <Stack.Screen name="cook" options={{ title: 'Cook it' }} />
      <Stack.Screen name="eat-out" options={{ title: 'Eat out' }} />
      <Stack.Screen name="potluck/new" options={{ title: 'Set up a potluck' }} />
      <Stack.Screen name="potluck/[id]" options={{ title: 'Potluck' }} />
      <Stack.Screen name="p/[id]" options={{ title: 'Potluck invitation' }} />
      <Stack.Screen name="welcome" options={{ title: "Welcome to Mom's Kitchen" }} />
      <Stack.Screen name="setup" options={{ title: 'Set up' }} />
      <Stack.Screen name="supporter" options={{ title: 'Chip in' }} />
      <Stack.Screen name="about" options={{ title: 'About and privacy' }} />
      <Stack.Screen name="trouble" options={{ title: 'Something went wrong' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      <StoreProvider>
        <StatusBar style="light" />
        <Routes />
      </StoreProvider>
    </ThemeProvider>
  );
}
