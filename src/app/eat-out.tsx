import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  api,
  BUDGETS,
  capitalize,
  demoPlace,
  errorMessage,
  locateMessage,
  locateOnce,
  dishMapsUrl,
  mapsSearchUrl,
  priceMarks,
  restaurantLine,
  type Budget,
  type Restaurant,
  type RestaurantsResponse,
} from '@/data';
import { useCurrentDish, useLog, usePrefs, useUsage } from '@/state';
import { colors, spacing } from '@/theme';
import {
  BackLink,
  Body,
  Busy,
  Card,
  CardRow,
  CardTitle,
  Chip,
  Field,
  H1,
  H2,
  Label,
  Note,
  NumberDisc,
  PrimaryButton,
  RowTitle,
  Screen,
  SecondaryButton,
  Segmented,
  Small,
  TextLink,
} from '@/ui';

type RadiusKm = 1 | 3 | 5;
const RADII: readonly RadiusKm[] = [1, 3, 5];
const BUDGET_NAMES: Record<Budget, string> = { 1: 'cheap', 2: 'moderate', 3: 'pricey', 4: 'any price' };
/** The prototype lists three places under the top pick. */
const REST_COUNT = 3;

const SUPPORTER_PERKS = [
  'Ranked by rating and number of reviews',
  'Kept inside your budget',
  'Limited to the distance you choose',
  'Only places open now, if you like',
] as const;

export default function EatOutScreen() {
  const { dish, current } = useCurrentDish();
  const { prefs, setPrefs } = usePrefs();
  const { plan, isSupporter } = useUsage();
  const { logDish } = useLog();

  const [budget, setBudget] = useState<Budget>(prefs.budget);
  const [radius, setRadius] = useState<RadiusKm>(5);
  const [openNow, setOpenNow] = useState(true);

  // Where to look. This is the only screen that asks: cooking at home never needs it.
  const [editingPlace, setEditingPlace] = useState(false);
  // The area typed last time is where to look, unless a supporter shared a location to rank around.
  const [typedArea, setTypedArea] = useState(() => (isSupporter && prefs.place ? '' : prefs.area.trim()));
  const [areaDraft, setAreaDraft] = useState(typedArea);
  const [locating, setLocating] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  // The answer (or the failure) for one set of filters, tagged with the request it belongs to.
  const [result, setResult] = useState<{ key: string; res: RestaurantsResponse | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Opened directly with nothing picked: go and pick first.
  useEffect(() => {
    if (!dish) router.replace('/');
  }, [dish]);

  const name = dish?.name ?? '';
  const term = dish?.searchTerm ?? '';
  const lat = prefs.place?.lat ?? null;
  const lng = prefs.place?.lng ?? null;
  const byArea = typedArea !== '';

  const hasPlace = lat != null && lng != null;
  // Only the supporter list needs the backend. The free answer is a maps link built right here,
  // so it costs nothing, works offline and never waits. A typed area goes straight to the map too.
  const asks = isSupporter && !byArea && hasPlace;

  const requestKey = [name, term, lat, lng, budget, radius, openNow, plan, attempt].join('|');

  useEffect(() => {
    if (!term || !asks) return;
    let alive = true;
    api
      .restaurants({ dish: name, searchTerm: term, near: lat != null && lng != null ? { lat, lng } : null, budget, radiusKm: radius, openNow })
      .then((res) => {
        if (alive) setResult({ key: requestKey, res, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setResult({ key: requestKey, res: null, error: errorMessage(e) });
      });
    return () => {
      alive = false;
    };
  }, [name, term, lat, lng, budget, radius, openNow, asks, requestKey]);

  const settled = result?.key === requestKey;
  const loading = asks && !settled;
  const error = asks && settled ? (result?.error ?? null) : null;
  // While a new search runs, keep the last answer so the list stays put.
  const data = asks ? (result?.res ?? null) : null;

  if (!dish) {
    return (
      <Screen>
        <Busy label="Let me think about what you should eat." />
      </Screen>
    );
  }

  // The supporter view, unless the backend says this account only gets the link.
  const ranked = isSupporter && !byArea && data?.access !== 'maps-link';
  /** A supporter who has not said where they are: there is no centre to rank around. */
  const needsPlace = ranked && !hasPlace;
  const top: Restaurant | undefined = ranked ? data?.restaurants[0] : undefined;
  const rest = ranked && data ? data.restaurants.slice(1, 1 + REST_COUNT) : [];
  // Only supporters share a location, so only they are ever "near your location".
  const placeLabel = prefs.place && prefs.place.label !== 'your location' ? prefs.place.label : '';
  const area = byArea ? typedArea : (isSupporter && (placeLabel || data?.area || prefs.place?.label)) || 'you';
  const mapsUrl = byArea ? mapsSearchUrl(`${term} restaurant near ${typedArea}`) : (data?.mapsUrl ?? dishMapsUrl(term));

  const openInMaps = (
    <SecondaryButton label="Open in maps" icon="external" href={mapsUrl} accessibilityHint={`Opens a maps search for ${term} restaurants in a new tab or your maps app.`} />
  );

  const locateMe = async () => {
    setLocating(true);
    setPlaceError(null);
    const found = await locateOnce();
    setLocating(false);
    if (!found.ok) {
      setPlaceError(locateMessage(found.reason));
      return;
    }
    setPrefs({ place: { lat: found.lat, lng: found.lng, label: 'your location' } });
    setTypedArea('');
    setAreaDraft('');
    setEditingPlace(false);
  };

  const clearArea = () => {
    setTypedArea('');
    setPrefs({ area: '' });
    setAreaDraft('');
    setPlaceError(null);
    setEditingPlace(false);
  };

  const lookInArea = () => {
    const value = areaDraft.trim();
    if (!value) {
      setPlaceError('Tell me a neighbourhood, a street or a city first.');
      return;
    }
    setTypedArea(value);
    setPrefs({ area: value });
    setPlaceError(null);
    setEditingPlace(false);
  };

  const going = () => {
    logDish(dish, 'ate-out', top ? { place: top.name } : undefined);
    // Back to the tabs that are already open, not a second set stacked on top of this screen.
    router.dismissTo('/week');
  };

  /** Demo only: search around the sample neighbourhood when the device will not say where it is. */
  const useDemoPlace = () => {
    if (!demoPlace) return;
    setPrefs({ place: { ...demoPlace } });
    setTypedArea('');
    setAreaDraft('');
    setPlaceError(null);
    setEditingPlace(false);
  };
  const demoPlaceLink =
    demoPlace && (placeError || byArea) ? (
      <TextLink label={`Look around ${demoPlace.label} instead`} size={14} accessibilityHint="Uses the sample neighbourhood in this demo" onPress={useDemoPlace} />
    ) : null;

  const toPlan = () => router.push({ pathname: '/supporter', params: { from: 'eat-out' } });

  if (!isSupporter) {
    // The free plan (EatOutFree): the map, already searched, and what the supporter list adds.
    return (
      <Screen>
        <BackLink label={current?.meal === 'lunch' ? "Today's pick" : "Tonight's pick"} fallback="/dish" />

        <View style={styles.titleBlock}>
          <H1>{`${capitalize(term)} near you`}</H1>
          {editingPlace ? null : (
            <View style={styles.nearRow}>
              <Body tone="soft" numberOfLines={1} style={styles.shrink} aria-live="polite">{`Near ${byArea ? typedArea : 'you'}.`}</Body>
              <TextLink
                label="Change"
                size={16}
                accessibilityLabel="Change where I look"
                onPress={() => {
                  setPlaceError(null);
                  setAreaDraft(typedArea);
                  setEditingPlace(true);
                }}
              />
            </View>
          )}
        </View>

        {editingPlace ? (
          <View style={styles.field}>
            <View style={styles.areaRow}>
              <Field
                label="Where should I look"
                value={areaDraft}
                onChangeText={setAreaDraft}
                placeholder="Street or neighbourhood"
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={lookInArea}
                autoFocus
                style={styles.flex}
              />
              <SecondaryButton label="Look here" compact onPress={lookInArea} />
            </View>
            {placeError ? <Small tone="warn">{placeError}</Small> : null}
            {byArea ? <TextLink label="Look near me instead" size={14} onPress={clearArea} /> : null}
          </View>
        ) : null}

        <PrimaryButton
          label="Open in maps"
          icon="pin"
          href={mapsUrl}
          accessibilityHint={`Opens a maps search for ${term} restaurants in a new tab or your maps app.`}
        />

        <Note>{`I'll open the map with ${term} already searched. Go where lots of people have reviewed. 4.6 from 2,000 beats 4.9 from 6.`}</Note>

        <SecondaryButton
          label="I'm going"
          accessibilityHint={`Logs ${dish.name} as eaten out and opens your week.`}
          onPress={going}
          style={styles.goingFree}
        />

        <Card padding={20}>
          <H2>With the supporter list</H2>
          <Body tone="soft" style={styles.perksLead}>
            Supporters get the places ranked for you, here in the app.
          </Body>
          <View accessibilityRole="list">
            {SUPPORTER_PERKS.map((perk, i) => (
              <Body key={perk} role="listitem" style={[styles.perk, i > 0 ? styles.perkRule : null]}>
                {perk}
              </Body>
            ))}
          </View>
          <SecondaryButton label="See the ranked list" onPress={toPlan} accessibilityHint="The ranked list comes with the supporter plan" style={styles.rankedButton} />
          <TextLink label="What's the supporter plan" size={14} align="center" onPress={toPlan} style={styles.planLink} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <BackLink label={dish.name} fallback="/dish" />

      <View style={styles.titleBlock}>
        <H1>{`Best ${term} near you`}</H1>
        <View style={styles.nearRow}>
          <Body tone="soft">{`Near ${area}.`}</Body>
          <TextLink
            label={editingPlace ? 'Close' : 'Change'}
            size={16}
            accessibilityLabel={editingPlace ? 'Close the place options' : 'Change where I look'}
            onPress={() => {
              setPlaceError(null);
              setEditingPlace(!editingPlace);
            }}
          />
        </View>
      </View>

      {editingPlace ? (
        <Card gap={spacing.md}>
          <SecondaryButton label="Use my location" icon="pin" loading={locating} disabled={locating} onPress={() => void locateMe()} />
          <View style={styles.areaRow}>
            <Field
              label="Or type an area"
              value={areaDraft}
              onChangeText={setAreaDraft}
              placeholder="Leslieville, Toronto"
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={lookInArea}
              style={styles.flex}
            />
            <SecondaryButton label="Look here" compact onPress={lookInArea} />
          </View>
          {placeError ? <Small tone="ink">{placeError}</Small> : null}
          {demoPlaceLink}
          {byArea ? <TextLink label={`Stop looking in ${typedArea}`} size={14} accessibilityHint="Goes back to looking near you" onPress={clearArea} /> : null}
        </Card>
      ) : null}

      {ranked && !needsPlace ? (
        <>
          <View style={styles.field}>
            <Label>Budget, up to</Label>
            <Segmented<Budget>
              accessibilityLabel="Budget, up to"
              options={BUDGETS.map((b) => ({ value: b, label: priceMarks(b), accessibilityLabel: `${priceMarks(b)}, ${BUDGET_NAMES[b]}` }))}
              value={budget}
              onChange={setBudget}
            />
          </View>

          <View style={styles.chips}>
            <View accessibilityRole="radiogroup" accessibilityLabel="How far to look" style={[styles.chips, styles.shrink]}>
              {RADII.map((km) => (
                <Chip key={km} role="radio" label={`Within ${km} km`} selected={radius === km} onPress={() => setRadius(km)} />
              ))}
            </View>
            <Chip label="Open now" selected={openNow} onPress={() => setOpenNow(!openNow)} />
          </View>
        </>
      ) : null}

      {needsPlace ? (
        <Card gap={spacing.md}>
          <Body>{"Tell me where you are and I'll rank what's nearby. Until then, the map can show you what's around."}</Body>
          <SecondaryButton label="Use my location" icon="pin" loading={locating} disabled={locating} onPress={() => void locateMe()} />
          {placeError && !editingPlace ? <Small tone="ink">{placeError}</Small> : null}
          {editingPlace ? null : demoPlaceLink}
          {openInMaps}
        </Card>
      ) : error ? (
        <View style={styles.field}>
          <Small tone="warn">{error}</Small>
          <SecondaryButton label="Try again" onPress={() => setAttempt(attempt + 1)} />
          {/* The map needs nothing from me, so it is still on offer when my list is not. */}
          {openInMaps}
        </View>
      ) : ranked ? (
        loading || !data ? (
          <Busy label={`Looking for the best ${term} around.`} />
        ) : top ? (
          <>
            <Card variant="plate" gap={10}>
              <CardTitle>{top.name}</CardTitle>
              <Small tone="onPlateSoft" weight="bold">
                {restaurantLine(top)}
              </Small>
              {top.why ? (
                <Note bare live>
                  {top.why}
                </Note>
              ) : null}
              <SecondaryButton
                label="Get directions"
                accessibilityLabel={`Get directions to ${top.name}`}
                accessibilityHint="Opens the map in a new tab or your maps app."
                href={top.mapsUrl}
                style={styles.directions}
              />
            </Card>

            {rest.length > 0 ? (
              <Card divided>
                {rest.map((r, i) => (
                  <CardRow
                    key={r.id}
                    href={r.mapsUrl}
                    accessibilityLabel={`Number ${i + 2}, ${r.name}. ${restaurantLine(r)}`}
                    accessibilityHint="Opens the map in a new tab or your maps app.">
                    <NumberDisc n={i + 2} />
                    <View style={styles.rowText}>
                      <RowTitle>{r.name}</RowTitle>
                      <Small>{restaurantLine(r)}</Small>
                    </View>
                  </CardRow>
                ))}
              </Card>
            ) : null}
          </>
        ) : (
          <Card padding={18} gap={spacing.md}>
            <Body>{"I can't find anything that fits those filters. Raise the budget or let me look a little farther out."}</Body>
            {openInMaps}
          </Card>
        )
      ) : (
        <Card gap={spacing.md}>
          <Body>
            {byArea
              ? `I can't rank places around a typed area yet, so I'll hand you to the map for ${term} near ${typedArea}.`
              : `I'll hand you to the map for ${term} near you. Look for a place with a good rating and a lot of reviews behind it.`}
          </Body>
          {openInMaps}
          {editingPlace ? null : demoPlaceLink}
        </Card>
      )}

      {needsPlace ? null : ranked ? (
        <Small>{"I rank by rating and by how many people reviewed, so 4.9 from 6 reviews doesn't beat 4.6 from 2,000."}</Small>
      ) : null}

      <PrimaryButton
        label="I'm going"
        accessibilityHint={top ? `Logs ${dish.name} at ${top.name} as eaten out and opens your week.` : `Logs ${dish.name} as eaten out and opens your week.`}
        onPress={going}
        style={styles.going}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleBlock: { gap: 6 },
  nearRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, marginVertical: -spacing.sm },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  areaRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  rowText: { flex: 1, minWidth: 0 },
  directions: { marginTop: spacing.xs },
  going: { marginTop: spacing.sm },
  shrink: { flexShrink: 1, minWidth: 0 },
  perksLead: { marginTop: spacing.sm, marginBottom: spacing.xs },
  perk: { paddingVertical: spacing.md },
  perkRule: { borderTopWidth: 2, borderTopColor: colors.line },
  rankedButton: { marginTop: spacing.md },
  planLink: { marginTop: spacing.xs },
  goingFree: { marginTop: spacing.sm },
});
