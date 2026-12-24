import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { api, dayKey, errorMessage, scaleQty, type Ingredient, type Recipe, type TasteProfile } from '@/data';
import { mealForNow, useCurrentDish, useFridge, useLog, usePrefs } from '@/state';
import { bodyFamily, colors, type } from '@/theme';
import {
  AllergyNote,
  BackLink,
  Body,
  Busy,
  Card,
  H1,
  H2,
  Note,
  NumberDisc,
  PrimaryButton,
  Screen,
  Segmented,
  Small,
  Stepper,
  Tag,
  TextLink,
  TroubleBody,
} from '@/ui';

type Kind = Recipe['kind'];

const KINDS: readonly { value: Kind; label: string }[] = [
  { value: 'write', label: 'Write me one' },
  { value: 'find', label: 'Find a real one' },
];

const MIN_SERVINGS = 1;
/** The prototype stops at 8; a potluck link can open the recipe for up to 20. */
const MAX_SERVINGS = 8;
const MAX_SERVINGS_PARAM = 20;
const DEFAULT_SERVINGS = 2;

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? '') : (value ?? '')).trim();

/** A whole number of servings from the URL, or null when it is missing or nonsense. */
function parseServings(text: string): number | null {
  const n = Math.round(Number(text));
  if (!text || !Number.isFinite(n) || n < MIN_SERVINGS) return null;
  return Math.min(MAX_SERVINGS_PARAM, n);
}

/** A dollar amount from the URL, or null when it is missing or nonsense. */
function parseDollars(text: string): number | null {
  const n = Number(text);
  return text && Number.isFinite(n) && n >= 0 && n < 1000 ? n : null;
}

function IngredientRow({ ingredient, factor, last }: { ingredient: Ingredient; factor: number; last: boolean }) {
  const qty = scaleQty(ingredient, factor);
  const tag = ingredient.have ? 'Have' : 'Buy';
  return (
    <View accessible accessibilityLabel={`${qty} ${ingredient.name}, ${tag.toLowerCase()}`} style={[styles.ingredient, last ? styles.ingredientLast : null]}>
      <Text style={[type.small, styles.qty]}>{qty}</Text>
      <Text style={[type.small, styles.item]}>{ingredient.name}</Text>
      <Tag label={tag} variant={ingredient.have ? 'have' : 'buy'} />
    </View>
  );
}

export default function CookScreen() {
  const params = useLocalSearchParams<{ dish?: string; servings?: string; invent?: string; from?: string; cook?: string; out?: string }>();
  const paramDish = first(params.dish);
  const paramServings = parseServings(first(params.servings));
  const invent = first(params.invent) === '1';
  const fromFridge = invent || first(params.from) === 'fridge';
  // A fridge idea brings its costs along, so the week log can say what cooking it saved.
  const paramCook = parseDollars(first(params.cook));
  const paramOut = parseDollars(first(params.out));

  const { dish: current } = useCurrentDish();
  const { prefs, taste } = usePrefs();
  const picky = taste.diets.length > 0 || taste.avoid.length > 0;
  const fridge = useFridge();
  const { logDish, add } = useLog();

  // The dish to cook: the one named in the link, else the current pick.
  const name = paramDish || current?.name || '';
  const fromPick = !invent && current != null && current.name.toLowerCase() === name.toLowerCase();
  const nothingToCook = !invent && !name;

  const [kind, setKind] = useState<Kind>('write');
  /** The last answer, stamped with the request it answers; an older stamp means we are still waiting. */
  const [result, setResult] = useState<{ key: string; recipe: Recipe | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Null until the cook touches the stepper; then their number wins over the recipe's. */
  const [chosenServings, setChosenServings] = useState<number | null>(paramServings);
  const [logged, setLogged] = useState(false);

  // Opened directly with nothing picked: there is nothing to cook, so go and decide.
  useEffect(() => {
    if (nothingToCook) router.replace('/');
  }, [nothingToCook]);

  // Plain strings so the effect below only runs again when the contents really change.
  const fridgeKey = JSON.stringify(fridge.items);
  const tasteKey = JSON.stringify(taste);
  const askServings = paramServings ?? DEFAULT_SERVINGS;
  const requestKey = JSON.stringify([invent, kind, name, askServings, fridgeKey, tasteKey, attempt]);

  useEffect(() => {
    if (nothingToCook) return;
    let alive = true;
    const items = JSON.parse(fridgeKey) as string[];
    const profile = JSON.parse(tasteKey) as TasteProfile;
    const request = invent
      ? api.inventFromFridge({ fridge: items, taste: profile, servings: askServings })
      : api.recipe({ kind, dish: name, servings: askServings, taste: profile, fridge: items });
    request
      .then((next) => {
        if (alive) setResult({ key: requestKey, recipe: next, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setResult({ key: requestKey, recipe: null, error: errorMessage(e) });
      });
    return () => {
      alive = false;
    };
  }, [nothingToCook, invent, kind, name, askServings, fridgeKey, tasteKey, requestKey]);

  if (nothingToCook) {
    return (
      <Screen>
        <Busy label="Let me pick something first." />
      </Screen>
    );
  }

  const busy = result?.key !== requestKey;
  const shown = busy ? null : result.recipe;
  const error = busy ? null : result.error;
  const servings = chosenServings ?? shown?.servings ?? DEFAULT_SERVINGS;
  const maxServings = Math.max(MAX_SERVINGS, paramServings ?? 0);
  const factor = shown && shown.servings > 0 ? servings / shown.servings : 1;
  const minutes = shown?.minutes ?? (fromPick ? current.minutes : null);
  const source = shown?.source ?? null;
  const sourceUrl = source?.url ?? null;

  // The back link names the dish when we came from its page; otherwise the title goes in the sub-line.
  const backLabel = fromFridge ? 'Fridge' : fromPick ? current.name : 'Back';
  const title = fromPick ? '' : (shown?.title ?? name);
  const timeLine = minutes != null ? `About ${minutes} minutes, start to plate.` : '';
  const subLine = [title ? `${title}.` : '', timeLine].filter(Boolean).join(' ');

  const sourceLine = invent
    ? 'I made this one up from only what is in your fridge.'
    : kind === 'write'
      ? `I wrote this one around your fridge, your diet and your ${prefs.minutes} minutes.`
      : 'A published recipe from a free recipe database. I link back to where it came from.';

  const madeIt = () => {
    if (!shown || logged) return;
    setLogged(true);
    if (fromPick) logDish(current, 'cooked');
    else {
      const cost = paramCook ?? 0;
      const saved = paramCook != null && paramOut != null ? Math.max(0, paramOut - paramCook) : 0;
      add({ day: dayKey(), meal: mealForNow(), dish: paramDish || shown.title, how: 'cooked', place: null, cost, saved });
    }
    // Back to the tabs that are already open, not a second set stacked on top of this screen.
    router.dismissTo('/week');
  };

  return (
    <Screen>
      <BackLink label={backLabel} fallback={fromFridge ? '/fridge' : fromPick ? '/dish' : '/'} />

      <View style={styles.titleBlock}>
        <H1>Let&apos;s cook it</H1>
        {subLine ? <Body tone="soft">{subLine}</Body> : null}
      </View>

      {invent ? null : <Segmented options={KINDS} value={kind} onChange={setKind} accessibilityLabel="Where the recipe comes from" />}
      <Small style={invent ? null : styles.sourceLine}>{sourceLine}</Small>

      <View style={styles.ingredientsHead}>
        <H2>Ingredients</H2>
        <Stepper
          value={servings}
          onChange={setChosenServings}
          min={MIN_SERVINGS}
          max={maxServings}
          format={(n) => `Serves ${n}`}
          decrementLabel="Fewer servings"
          incrementLabel="More servings"
        />
      </View>

      {busy ? <Busy label={invent ? 'Seeing what I can make of it.' : kind === 'find' ? 'Looking one up for you.' : 'Writing it down for you.'} /> : null}

      {!busy && error ? (
        <View style={styles.errorBlock}>
          <Body weight="bold" accessibilityLiveRegion="polite">
            The stove won&apos;t light. The recipe could not be made this time, and nothing was counted against today&apos;s picks.
          </Body>
          <TroubleBody onRetry={() => setAttempt((n) => n + 1)} />
        </View>
      ) : null}

      {shown ? (
        <>
          {shown.ingredients.length ? (
            <Card padding={0}>
              <View style={styles.ledger}>
                {shown.ingredients.map((ingredient, i) => (
                  <IngredientRow key={`${ingredient.name}-${i}`} ingredient={ingredient} factor={factor} last={i === shown.ingredients.length - 1} />
                ))}
              </View>
            </Card>
          ) : (
            <Small>This one came without an ingredient list. The steps below will tell you what to get out.</Small>
          )}

          {picky ? <AllergyNote /> : null}

          {shown.note ? <Note>{shown.note}</Note> : null}

          <H2 boxStyle={styles.stepsHead}>Steps</H2>
          {shown.steps.length ? (
            <View accessibilityRole="list" style={styles.steps}>
              {shown.steps.map((step, i) => (
                <View key={i} role="listitem" accessible accessibilityLabel={`Step ${i + 1}. ${step}`} style={styles.step}>
                  <NumberDisc n={i + 1} />
                  <Body style={styles.stepText}>{step}</Body>
                </View>
              ))}
            </View>
          ) : (
            <Small>No steps came with this one. Try the other kind of recipe above.</Small>
          )}

          {shown.tip ? <Small>{shown.tip}</Small> : null}

          {source ? (
            <View style={styles.source}>
              <Small>
                {'This recipe comes from '}
                <Text style={{ fontFamily: bodyFamily('bold'), color: colors.ink }}>{source.name}</Text>
                {'.'}
              </Small>
              {sourceUrl ? (
                <TextLink
                  label="See where it came from"
                  size={14}
                  accessibilityLabel={`See where it came from, ${source.name}`}
                  accessibilityHint="Opens the original recipe in a new tab or your browser"
                  href={sourceUrl}
                />
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}

      {/* While the Trouble content is up, its Try again is the one primary button. */}
      {!busy && error ? null : (
        <PrimaryButton label="I made it" onPress={madeIt} disabled={!shown || logged} accessibilityHint="Adds it to your week as cooked" style={styles.made} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: 6 },
  sourceLine: { marginTop: -6 },
  ingredientsHead: { marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  errorBlock: { gap: 16 },
  ledger: { paddingVertical: 4, paddingHorizontal: 16 },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: colors.line },
  ingredientLast: { borderBottomColor: colors.transparent },
  qty: { width: 74, color: colors.ink, fontFamily: bodyFamily('extraBold') },
  item: { flex: 1, minWidth: 0, color: colors.ink },
  stepsHead: { marginTop: 8, alignSelf: 'stretch' },
  steps: { gap: 3 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, backgroundColor: colors.slab },
  stepText: { flex: 1, minWidth: 0, paddingTop: 2 },
  source: { gap: 0 },
  made: { marginTop: 8 },
});
