import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MOODS, type Meal, type Mood } from '@/data';
import { mealForNow, useDecide } from '@/state';
import { BackLink, Body, H1, Screen, TroubleBody } from '@/ui';

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? '') : (value ?? ''));

/**
 * "Something went wrong": shown when a pick could not be made. The failed pick was not counted.
 * The params carry what was asked for, so Try again asks the same thing.
 */
export default function TroubleScreen() {
  const params = useLocalSearchParams<{ meal?: string; moods?: string; another?: string }>();
  const mealParam = first(params.meal);
  const meal: Meal = mealParam === 'lunch' || mealParam === 'dinner' ? mealParam : mealForNow();
  const moods = first(params.moods)
    .split(',')
    .filter((m): m is Mood => (MOODS as readonly string[]).includes(m));
  const another = first(params.another) === '1';

  const { decide, busy } = useDecide();
  const [stillFailing, setStillFailing] = useState<string | null>(null);

  const retry = async () => {
    setStillFailing(null);
    const result = await decide({ meal, moods, another });
    if (result.ok) router.dismissTo('/dish');
    else if (result.reason === 'cap') router.dismissTo('/');
    else if (result.reason === 'error') setStillFailing("Still no luck. Give it a minute and try again. That one didn't count either.");
  };

  return (
    <Screen>
      <BackLink label="Decide" onPress={() => router.dismissTo('/')} />
      <View style={styles.title}>
        <H1>The stove won&apos;t light</H1>
        <Body tone="soft">The pick could not be made this time. Nothing was counted against today&apos;s picks.</Body>
      </View>
      <TroubleBody onRetry={() => void retry()} retrying={busy} stillFailing={stillFailing} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
});
