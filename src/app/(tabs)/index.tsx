import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { capitalize, clockLabel, dayKey, MOODS, numberWord, PRICE_LABEL, priceMarks, splitList, type Autopilot, type Meal, type Mood } from '@/data';
import { mealForNow, useCurrentDish, useDecide, useFridge, useLog, usePrefs, useUsage } from '@/state';
import { bodyFamily, colors, layout, spacing, type } from '@/theme';
import { Card, Chip, H1, H2, Body, NavRow, Note, PrimaryButton, Screen, Small, TextLink, Tiles, Wordmark, type TileOption } from '@/ui';

/** A sun for lunch, a moon for dinner. */
const MEAL_OPTIONS: readonly TileOption<Meal>[] = [
  { value: 'lunch', label: 'Lunch', art: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM11 0h2v4.5h-2zM11 19.5h2V24h-2zM0 11h4.5v2H0zM19.5 11H24v2h-4.5zM2.8 4.2l1.4-1.4L7.4 6 6 7.4zM16.6 18l1.4-1.4 3.2 3.2-1.4 1.4zM2.8 19.8 6 16.6 7.4 18l-3.2 3.2zM16.6 6l3.2-3.2 1.4 1.4L18 7.4z' },
  { value: 'dinner', label: 'Dinner', art: 'M14.5 1A11.5 11.5 0 1 0 23 17.5 9.5 9.5 0 0 1 14.5 1z' },
];

/** "HH:MM" as minutes since midnight, or null when it is not a time. */
function minutesOf(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

/** The next autopilot time from now: today's lunch or dinner, else tomorrow's first one. */
function nextAutopilotTime(autopilot: Autopilot, now: Date = new Date()): string | null {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const times = [autopilot.lunchAt, autopilot.dinnerAt]
    .map((t) => ({ t, at: minutesOf(t) }))
    .filter((x): x is { t: string; at: number } => x.at != null)
    .sort((a, b) => a.at - b.at);
  if (times.length === 0) return null;
  return (times.find((x) => x.at > nowMinutes) ?? times[0]).t;
}

/** "Eggs, rice, spinach + 3 more" */
function fridgeLine(items: readonly string[]): string {
  if (items.length === 0) return 'Nothing listed yet';
  const shown = capitalize(items.slice(0, 3).join(', '));
  return items.length > 3 ? `${shown} + ${items.length - 3} more` : shown;
}

function KnowRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.knowRow}>
      <Small style={styles.knowLabel}>{label}</Small>
      <Small tone="ink" weight="bold" style={styles.knowValue}>
        {value}
      </Small>
    </View>
  );
}

export default function DecideScreen() {
  const { prefs } = usePrefs();
  const { items: fridge } = useFridge();
  const { recent } = useLog();
  const { picksLeft, canPick, cap } = useUsage();
  const { current } = useCurrentDish();
  const { decide, busy, error, capReached, clearError } = useDecide();

  const [meal, setMeal] = useState<Meal>(() => mealForNow());
  // Nudges from an earlier pick today are kept, so coming back does not lose them.
  const [moods, setMoods] = useState<Mood[]>(() => (current && current.day === dayKey() ? current.moods : []));

  const toggleMood = (mood: Mood) => setMoods((on) => (on.includes(mood) ? on.filter((m) => m !== mood) : [...on, mood]));

  const onDecide = async () => {
    const result = await decide({ meal, moods });
    if (result.ok) router.push('/dish');
    // The pick failed and was not counted: the Trouble screen says so and offers Try again.
    else if (result.reason === 'error') {
      clearError();
      router.push({ pathname: '/trouble', params: { meal, moods: moods.join(',') } });
    }
  };

  // The pick already made today stays reachable without spending another one.
  const todaysPick = current && current.day === dayKey() ? current : null;

  const capped = capReached || !canPick;
  const nextAt = prefs.autopilot.on ? nextAutopilotTime(prefs.autopilot) : null;
  const picksLabel = picksLeft == null ? 'No daily limit' : `${picksLeft} ${picksLeft === 1 ? 'pick' : 'picks'} left today`;

  // Plain words while there are plenty; a block when it is the last one, or none.
  const fewLeft = capped || (picksLeft != null && picksLeft <= 1);

  const header = (
    <View style={styles.header}>
      <Wordmark mark />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={capped ? 'No picks left today' : picksLabel}
        accessibilityHint="Opens your plan on the You tab"
        onPress={() => router.push('/you')}
        style={({ pressed }) => [styles.picks, fewLeft && styles.picksFew, pressed && styles.pressed]}>
        <Text numberOfLines={1} style={[type.small, styles.picksText]}>
          {capped ? 'No picks left today' : picksLabel}
        </Text>
      </Pressable>
    </View>
  );

  if (capped) {
    const count = numberWord(cap ?? 0);
    return (
      <Screen tab>
        {header}
        <View style={styles.title}>
          <H1>{cap == null ? "That's all for today" : `That's ${count} for today`}</H1>
          <Body tone="soft">{cap == null ? 'Your picks come back tomorrow.' : `Your ${count} free picks come back tomorrow.`}</Body>
        </View>
        <Note>{`Each pick costs me a little, so I stop at ${cap == null ? 'that' : count}. I'll be back tomorrow with a fresh one.`}</Note>

        <H2>Still free today</H2>
        <Card divided>
          <NavRow title="Cook from your fridge" sub="Tell me what you have and get a meal idea." onPress={() => router.navigate('/fridge')} />
          <NavRow title="Look back at your week" sub="Everything you cooked and ate out." onPress={() => router.navigate('/week')} />
          {todaysPick ? (
            <NavRow
              title={`Go back to ${todaysPick.meal === 'dinner' ? "tonight's" : "today's"} pick`}
              sub={`${todaysPick.dish.name}. The recipe is still there for you.`}
              onPress={() => router.push('/dish')}
            />
          ) : null}
          <NavRow title="Plan a potluck" sub="Set the table and share one link." onPress={() => router.push({ pathname: '/potluck/new', params: { from: 'decide' } })} />
        </Card>

        <Body tone="soft">{`The supporter plan has no daily limit. ${PRICE_LABEL ? `It is ${PRICE_LABEL} a month. ` : ''}This is a hobby project, and the money only covers its costs.`}</Body>
        <PrimaryButton label="See the supporter plan" onPress={() => router.push({ pathname: '/supporter', params: { from: 'capped' } })} />
      </Screen>
    );
  }

  const greeting = prefs.name.trim() ? `Sit down, ${prefs.name.trim()}.` : 'Sit down.';
  const avoidList = splitList(prefs.avoid);
  const dietLine = [prefs.diets.length > 0 ? prefs.diets.join(', ') : avoidList.length > 0 ? '' : 'Anything goes', avoidList.length > 0 ? `no ${avoidList.join(', ')}` : '']
    .filter(Boolean)
    .join(' · ');
  const near = prefs.area.trim() || (prefs.place ? 'Your location' : '');

  return (
    <Screen
      tab
      // Always in reach: it was below the fold, and it is what this screen is for.
      footer={
        <PrimaryButton
          label="Decide for me"
          icon="decide"
          onPress={onDecide}
          loading={busy}
          accessibilityHint={`Picks ${meal} for you. Uses one pick.`}
        />
      }>
      {header}

      <H1 style={styles.question}>What are we eating?</H1>

      <Tiles options={MEAL_OPTIONS} value={meal} onChange={setMeal} accessibilityLabel="Meal" />

      <Note live>{`${greeting} I've got ${meal} figured out.`}</Note>

      <View style={styles.nudge}>
        <Body tone="soft">I&apos;ll pick either way. Or nudge me:</Body>
        <View style={styles.chips}>
          {MOODS.map((mood) => (
            <Chip key={mood} label={mood} selected={moods.includes(mood)} onPress={() => toggleMood(mood)} style={styles.mood} />
          ))}
        </View>
      </View>

      <Pressable accessibilityRole="link" accessibilityHint="Opens the You tab, where you can change it" onPress={() => router.push('/you')} style={({ pressed }) => pressed && styles.pressed}>
        <Card style={styles.know} gap={6}>
          <View style={styles.knowHead}>
            <H2 boxStyle={styles.shrink}>What I know about you</H2>
            <Text style={[type.control, styles.edit]}>Edit</Text>
          </View>
          <View style={styles.knowRows}>
            <KnowRow label="Diet" value={dietLine} />
            <KnowRow label="Budget" value={`${priceMarks(prefs.budget)} · ${prefs.minutes} min to cook`} />
            <KnowRow label="Fridge" value={fridgeLine(fridge)} />
            <KnowRow label="Not again" value={recent.length > 0 ? joinList(recent) : 'Nothing logged this week'} />
            {near ? <KnowRow label="Near" value={near} /> : null}
          </View>
        </Card>
      </Pressable>

      {todaysPick && !busy ? (
        <TextLink
          label={`Back to ${todaysPick.meal === 'dinner' ? "tonight's" : "today's"} pick: ${todaysPick.dish.name}`}
          align="center"
          accessibilityHint="Opens the dish I already picked. Does not use a pick."
          onPress={() => router.push('/dish')}
          style={styles.backToPick}
        />
      ) : null}

      {error ? (
        <Small tone="warn" center accessibilityLiveRegion="polite">
          {error}
        </Small>
      ) : null}

      {nextAt ? <Small center>{`Autopilot is on for ${clockLabel(nextAt)}. I can't send reminders yet, so come and ask me then.`}</Small> : null}

      <TextLink label="Planning a potluck" size={14} align="center" onPress={() => router.push({ pathname: '/potluck/new', params: { from: 'decide' } })} style={styles.potluck} />
    </Screen>
  );
}

/** Up to three recent dishes: "Pesto pasta, burger". */
function joinList(names: readonly string[]): string {
  const shown = names.slice(0, 3).join(', ');
  return names.length > 3 ? `${shown} + ${names.length - 3} more` : shown;
}

const styles = StyleSheet.create({
  // On very narrow screens the picks pill drops under the wordmark instead of being cut off.
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  picks: {
    flexShrink: 0,
    height: layout.touch,
    justifyContent: 'center',
  },
  picksFew: { paddingHorizontal: spacing.md, backgroundColor: colors.slab },
  pressed: { opacity: 0.92, transform: [{ translateY: 1 }] },
  picksText: { fontFamily: bodyFamily('bold'), color: colors.ink },
  title: { gap: 6 },
  // The one question of the day, as large as the column takes.
  question: { fontSize: 58, lineHeight: 54, marginTop: spacing.xs },
  nudge: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.seam },
  // Eight of them: two rows of four.
  mood: { flexGrow: 1, flexBasis: '23%', minWidth: 'auto', paddingHorizontal: 4 },
  shrink: { flexShrink: 1, minWidth: 0 },
  know: { paddingTop: 10 },
  knowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  edit: { fontSize: 14, textDecorationLine: 'underline', textDecorationColor: colors.accent },
  knowRows: { gap: 6 },
  knowRow: { flexDirection: 'row' },
  knowLabel: { width: 84 },
  knowValue: { flex: 1 },
  backToPick: { marginVertical: -spacing.sm },
  potluck: { marginTop: -spacing.sm },
});
