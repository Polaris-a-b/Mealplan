import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BUDGETS, DIETS, FREE_DAILY_PICKS, PRICE_LABEL, capitalize, numberWord, priceMarks, type Autopilot } from '@/data';
import { usePrefs, useUsage } from '@/state';
import { AllergyNote, Body, Card, Chip, Divider, Field, H1, H2, Label, Note, RowTitle, Screen, SecondaryButton, Segmented, Slider, Small, Switch, TextLink } from '@/ui';

const MIN_MINUTES = 15;
const MAX_MINUTES = 90;

const BUDGET_NAMES = ['Cheap', 'Moderate', 'Pricey', 'Splurge'] as const;
const BUDGET_OPTIONS = BUDGETS.map((value) => ({ value, label: priceMarks(value), accessibilityLabel: BUDGET_NAMES[value - 1] }));

/** 'H:MM' or 'HH:MM' on a 24 hour clock, returned as 'HH:MM'; null when it is not a time. */
function parseClock(text: string): string | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
  return match ? `${(match[1] ?? '').padStart(2, '0')}:${match[2] ?? '00'}` : null;
}

function TimeField({ label, value, onCommit }: { label: string; value: string; onCommit: (time: string) => void }) {
  /** What is being typed; null when the field just shows the stored time. */
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      label={label}
      value={draft ?? value}
      onChangeText={(text) => {
        setDraft(text);
        const time = parseClock(text);
        if (time) onCommit(time);
      }}
      onBlur={() => setDraft(null)}
      strong
      height={48}
      placeholder="HH:MM"
      maxLength={5}
      keyboardType="numbers-and-punctuation"
      autoCorrect={false}
      accessibilityHint="24 hour time, hours then minutes"
      style={styles.half}
    />
  );
}

export default function YouScreen() {
  const { prefs, setPrefs, toggleDiet, setAutopilot } = usePrefs();
  const { isSupporter, setPlan } = useUsage();
  const [planBusy, setPlanBusy] = useState(false);
  const [planNote, setPlanNote] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const { autopilot } = prefs;
  const setTime = (key: keyof Pick<Autopilot, 'lunchAt' | 'dinnerAt'>) => (time: string) => setAutopilot({ [key]: time });

  const backToFree = async () => {
    if (planBusy) return;
    setPlanBusy(true);
    setPlanNote(null);
    setPlanError(null);
    try {
      await setPlan('free');
      setPlanNote('You are back on the free plan.');
    } catch {
      setPlanError('I could not change the plan just now. Try again in a minute.');
    } finally {
      setPlanBusy(false);
    }
  };

  return (
    <Screen tab gap={18}>
      <H1>You</H1>

      <Note>Tell me once. I&apos;ll remember.</Note>

      <Field
        label="What should I call you"
        value={prefs.name}
        onChangeText={(name) => setPrefs({ name })}
        height={48}
        placeholder="Your first name"
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={40}
      />

      <View style={styles.group}>
        <Label>Diet</Label>
        <View style={styles.chips}>
          {DIETS.map((diet) => (
            <Chip key={diet} label={diet} selected={prefs.diets.includes(diet)} onPress={() => toggleDiet(diet)} />
          ))}
        </View>
      </View>

      <Field
        label="Won't eat"
        value={prefs.avoid}
        onChangeText={(avoid) => setPrefs({ avoid })}
        height={48}
        placeholder="mushrooms, cilantro"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityHint="Separate things with commas"
      />
      <AllergyNote style={styles.allergy} />

      <View style={styles.group}>
        <Field
          label="Where you eat"
          value={prefs.area}
          onChangeText={(area) => setPrefs({ area })}
          height={48}
          placeholder="e.g. Queen St W, Toronto"
          autoCapitalize="words"
          maxLength={80}
          accessibilityHint="The area I search when you eat out"
        />
        {prefs.place ? (
          <View style={styles.between}>
            <Small style={styles.grow}>I also have your location, for finding places near you.</Small>
            <TextLink label="Forget it" size={14} accessibilityLabel="Forget my location" onPress={() => setPrefs({ place: null })} />
          </View>
        ) : null}
      </View>

      <View style={styles.group}>
        <Label>Usual budget</Label>
        <Segmented options={BUDGET_OPTIONS} value={prefs.budget} onChange={(budget) => setPrefs({ budget })} accessibilityLabel="Usual budget" />
      </View>

      <View style={styles.group}>
        <View style={styles.between}>
          <Label>Time to cook</Label>
          <Small tone="ink" weight="extraBold">{`${prefs.minutes} min`}</Small>
        </View>
        <Slider
          value={prefs.minutes}
          onChange={(minutes) => setPrefs({ minutes })}
          min={MIN_MINUTES}
          max={MAX_MINUTES}
          step={5}
          accessibilityLabel="Time to cook"
          formatValue={(n) => `${n} minutes`}
        />
      </View>

      <Card padding={20} gap={12}>
        <View style={styles.switchRow}>
          <H2 boxStyle={styles.grow}>
            Autopilot
          </H2>
          <Switch value={autopilot.on} onValueChange={(on) => setAutopilot({ on })} accessibilityLabel="Autopilot" />
        </View>
        <Small>Tell me when you usually eat and I&apos;ll remember. I can&apos;t send reminders yet, so for now you still have to ask.</Small>
        <View style={styles.times}>
          <TimeField label="Lunch at" value={autopilot.lunchAt} onCommit={setTime('lunchAt')} />
          <TimeField label="Dinner at" value={autopilot.dinnerAt} onCommit={setTime('dinnerAt')} />
        </View>
      </Card>

      <Card padding={20} gap={10}>
        <H2>{isSupporter ? "You're a supporter" : "You're on the free plan"}</H2>
        <Body tone="soft">
          {isSupporter
            ? 'Thank you. You get my ranked restaurant list right here in the app, and no daily limit.'
            : `${capitalize(numberWord(FREE_DAILY_PICKS))} picks a day, every recipe, and restaurant searches that open in your maps app.`}
        </Body>
        <Divider />
        <RowTitle style={styles.price}>{PRICE_LABEL ? `Supporter, ${PRICE_LABEL} a month` : 'Supporter'}</RowTitle>
        <Body tone="soft">
          {isSupporter
            ? 'It pays for the restaurant listings and nothing more.'
            : 'You get my ranked restaurant list right here in the app, and no daily limit. It pays for the restaurant listings and nothing more.'}
        </Body>
        {isSupporter ? (
          <SecondaryButton label="Go back to the free plan" onPress={() => void backToFree()} loading={planBusy} style={styles.planButton} />
        ) : (
          <SecondaryButton
            label="Chip in"
            onPress={() => router.push({ pathname: '/supporter', params: { from: 'you' } })}
            accessibilityHint="Shows what the supporter plan gives you"
            style={styles.planButton}
          />
        )}
        {planNote ? (
          <View accessibilityLiveRegion="polite">
            <Small>{planNote}</Small>
          </View>
        ) : null}
        {planError ? <Small tone="warn">{planError}</Small> : null}
      </Card>

      <TextLink label="About and privacy" size={14} align="center" onPress={() => router.push('/about')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  allergy: { marginTop: -8 },
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  times: { flexDirection: 'row', gap: 12 },
  half: { flex: 1, minWidth: 0 },
  price: { fontSize: 17, lineHeight: 22 },
  planButton: { marginTop: 4 },
});
