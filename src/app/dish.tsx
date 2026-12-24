import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { capitalize, dollars, weekdayLong, wholeDollars, type Dish } from '@/data';
import { useCurrentDish, useDecide, usePrefs } from '@/state';
import { colors, spacing } from '@/theme';
import { BackLink, Busy, Card, CardTitle, Chip, DishDiagram, H2, Note, PrimaryButton, Screen, SecondaryButton, Small, TextLink } from '@/ui';

/** "Thai · 30 min · halal": the diets shown are the ones this person keeps. */
function metaLine(dish: Dish, kept: readonly string[]): string {
  const diets = dish.diets.filter((d) => kept.includes(d)).map((d) => d.toLowerCase());
  return [dish.cuisine, `${dish.minutes} min`, ...diets].join(' · ');
}

export default function DishScreen() {
  const { current, dish, chooseAlternate } = useCurrentDish();
  const { prefs } = usePrefs();
  const { decide, busy, error, capReached, clearError } = useDecide();

  // Opened directly with nothing picked: go and pick first.
  useEffect(() => {
    if (!dish) router.replace('/');
  }, [dish]);

  if (!current || !dish) {
    return (
      <Screen>
        <Busy label="Let me think about what you should eat." />
      </Screen>
    );
  }

  const figNo = Math.max(1, current.offered.indexOf(dish.name) + 1);

  const another = async () => {
    const result = await decide({ meal: current.meal, moods: current.moods, another: true });
    // Not counted: the Trouble screen says so and can ask again.
    if (!result.ok && result.reason === 'error') {
      clearError();
      router.push({ pathname: '/trouble', params: { meal: current.meal, moods: current.moods.join(','), another: '1' } });
    }
  };

  return (
    <Screen gap={0} contentStyle={styles.content}>
      <View style={styles.top}>
        <BackLink />
        <Small weight="bold">{`${capitalize(current.meal)} · ${weekdayLong(current.day)}`}</Small>
      </View>

      <DishDiagram name={dish.name} figNo={figNo} parts={dish.parts} style={styles.diagram} />

      <Card variant="plate" style={styles.pick}>
        <CardTitle style={styles.name}>{dish.name}</CardTitle>
        <Small tone="onPlateSoft" weight="bold" style={styles.meta}>
          {metaLine(dish, prefs.diets)}
        </Small>
        <Note bare live style={styles.why}>
          {dish.reason}
        </Note>
      </Card>

      <H2 boxStyle={styles.how}>How are we doing this?</H2>
      <View style={styles.choices}>
        <PrimaryButton label="Cook it" sub={`About ${dollars(dish.costs.cook)} a serving`} onPress={() => router.push('/cook')} style={styles.flex} />
        <SecondaryButton label="Eat out" sub={`About ${wholeDollars(dish.costs.out)} each, with tip`} onPress={() => router.push('/eat-out')} style={styles.flex} />
      </View>

      <View style={styles.rest}>
        <Small weight="bold">Not feeling it?</Small>
        {dish.alternates.length > 0 ? (
          <View style={styles.chips}>
            {dish.alternates.map((o) => (
              <Chip key={o.id} label={o.name} accessibilityLabel={`Switch to ${o.name}`} disabled={busy} onPress={() => chooseAlternate(o.id)} style={styles.other} />
            ))}
          </View>
        ) : null}
        {busy ? (
          <Busy label="Thinking of something else." style={styles.busy} />
        ) : (
          <TextLink
            label="Something else entirely"
            accessibilityHint="Asks for a new pick. Uses one of today's picks."
            onPress={() => void another()}
            style={styles.another}
          />
        )}
        {error ? (
          <Small tone="warn" accessibilityLiveRegion="polite">
            {capReached ? `${error} The fridge and your week stay open, and they never count.` : error}
          </Small>
        ) : null}
        {capReached ? (
          <View style={styles.capRow}>
            <TextLink label="Cook from the fridge" onPress={() => router.dismissTo('/fridge')} />
            <TextLink label="See your week" onPress={() => router.dismissTo('/week')} />
            <TextLink label="See the supporter plan" onPress={() => router.push({ pathname: '/supporter', params: { from: 'dish' } })} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: spacing.screenTop },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  diagram: { marginTop: 12 },
  // The name plate sits right under the drawing: one card, picture and name.
  pick: { marginTop: 0, borderTopWidth: 5, borderTopColor: colors.accent },
  name: { fontSize: 52, lineHeight: 48 },
  meta: { marginTop: 8 },
  why: { marginTop: 12 },
  how: { marginTop: 24, marginBottom: 10 },
  choices: { flexDirection: 'row', gap: spacing.seam },
  // Pushed to the bottom of a tall screen, as in the prototype.
  rest: { marginTop: 'auto', paddingTop: spacing.xxl },
  chips: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.seam },
  other: { flexGrow: 1 },
  another: { marginTop: 6 },
  busy: { marginTop: 6, minHeight: 44 },
  capRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
});
