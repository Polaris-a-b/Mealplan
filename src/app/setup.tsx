import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DIETS, type Diet } from '@/data';
import { goHome } from '@/nav/go';
import { useOnboarding, usePrefs } from '@/state';
import { spacing } from '@/theme';
import { AllergyNote, BackLink, Chip, Field, H1, Label, Note, PrimaryButton, Screen, Segmented, Small, TextLink } from '@/ui';

const TIMES = [20, 40, 60] as const;
type Minutes = (typeof TIMES)[number];
const TIME_OPTIONS = TIMES.map((n) => ({ value: n, label: `${n} min`, accessibilityLabel: `${n} minutes` }));

/** The stored time, rounded to the nearest of the three choices. */
const nearestTime = (minutes: number): Minutes => TIMES.reduce((best, n) => (Math.abs(n - minutes) < Math.abs(best - minutes) ? n : best), TIMES[1]);

/** First run, after Welcome. Nothing is saved until "That's me, let's eat". */
export default function SetupScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { setOnboarded } = useOnboarding();

  const [name, setName] = useState(prefs.name);
  const [diets, setDiets] = useState<Diet[]>(prefs.diets);
  const [avoid, setAvoid] = useState(prefs.avoid);
  const [minutes, setMinutes] = useState<Minutes>(() => nearestTime(prefs.minutes));

  const toggleDiet = (diet: Diet) => setDiets((on) => (on.includes(diet) ? on.filter((d) => d !== diet) : [...on, diet]));

  const done = () => {
    setPrefs({ name: name.trim(), diets, avoid: avoid.trim(), minutes });
    setOnboarded(true);
    goHome();
  };

  const skip = () => {
    setOnboarded(true);
    goHome();
  };

  return (
    <Screen gap={18}>
      <BackLink label="Welcome" onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} />

      <H1>Tell me a little about you</H1>

      <Note>The more I know, the less I have to ask you later.</Note>

      <Field
        label="What should I call you"
        value={name}
        onChangeText={setName}
        placeholder="Your first name"
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={40}
      />

      <View style={styles.group}>
        <Label>Anything you don&apos;t eat</Label>
        <View role="group" aria-label="Anything you don't eat" style={styles.chips}>
          {DIETS.map((diet) => (
            <Chip key={diet} label={diet} selected={diets.includes(diet)} onPress={() => toggleDiet(diet)} />
          ))}
        </View>
      </View>

      <Field label="Won't eat" value={avoid} onChangeText={setAvoid} placeholder="e.g. mushrooms, cilantro" accessibilityHint="Separate things with commas" />
      <AllergyNote style={styles.allergy} />

      <View style={styles.group}>
        <Label>How much time on a weeknight</Label>
        <Segmented options={TIME_OPTIONS} value={minutes} onChange={setMinutes} accessibilityLabel="How much time on a weeknight" />
      </View>

      <Small>You can change all of this later under You.</Small>

      <PrimaryButton label="That's me, let's eat" onPress={done} />
      <TextLink label="Skip for now" size={14} align="center" onPress={skip} accessibilityHint="Goes to deciding without saving these answers" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  allergy: { marginTop: -8 },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
});
