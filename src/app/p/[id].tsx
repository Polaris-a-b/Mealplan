import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api, errorMessage, isApiError, newToken, openSlots, SLOT_LABEL, slotHint, type Potluck, type PotluckDiet, type Slot } from '@/data';
import { usePotlucks, usePrefs } from '@/state';
import { BackLink, Body, Busy, Chip, Field, H1, H2, Note, PrimaryButton, Screen, SecondaryButton, Small, TextLink, Wordmark } from '@/ui';

/**
 * The public guest link. It needs no account and no stored state: everything comes from the
 * id in the URL. What this device remembers (a name, a spot already claimed) is only a nicety.
 */

const NOTES = {
  ask: "Not sure what to bring? Ask me and I'll pick something that fits.",
  empty: "Tell me what you're bringing first, or let me decide.",
  done: "That's settled. I've put it on the table plan.",
} as const;


const DIET_PHRASE: Record<PotluckDiet, string> = {
  Vegetarian: 'one vegetarian',
  'Nut allergy': 'one nut allergy',
  Vegan: 'one vegan',
  'Gluten-free': 'one gluten-free',
  'Dairy-free': 'one dairy-free',
  Halal: 'one halal',
};

/** "Sunday, 6:00 pm, 8 people. One vegetarian, one nut allergy." */
function inviteLine(p: Potluck): string {
  const base = `${p.when ? `${p.when}, ` : ''}${p.people} people.`;
  if (!p.diets.length) return base;
  const diets = p.diets.map((d) => DIET_PHRASE[d]).join(', ');
  return `${base} ${diets.charAt(0).toUpperCase()}${diets.slice(1)}.`;
}

/** "Main, one open spot" or "Side, 3 open spots". */
function spotLabel(slot: Slot, open: readonly Slot[]): string {
  const count = open.filter((s) => s.kind === slot.kind).length;
  return `${SLOT_LABEL[slot.kind]}, ${count === 1 ? 'one open spot' : `${count} open spots`}`;
}

export default function PotluckGuestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { prefs } = usePrefs();
  const { find, remember, forget } = usePotlucks();
  const ref = find(id);
  const remembered = ref != null;

  const [potluck, setPotluck] = useState<Potluck | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [name, setName] = useState(prefs.name);
  const [picked, setPicked] = useState<string | null>(null);
  const [dish, setDish] = useState('');
  const [turn, setTurn] = useState(0);
  const [note, setNote] = useState<string>(NOTES.ask);
  const [suggesting, setSuggesting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The spot claimed in this visit. */
  const [claimedSlotId, setClaimedSlotId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .potluckGet(id)
      .then((p) => {
        if (!alive) return;
        setPotluck(p);
        setNotFound(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setNotFound(isApiError(e) && e.code === 'not_found');
        setLoadError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  // A potluck that is gone (expired, or removed by its host) comes off this device's list too.
  useEffect(() => {
    if (notFound && remembered) forget(id);
    // `forget` is a new function each render; the flags are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notFound, remembered, id]);

  // Opened from the Week tab there is somewhere to go back to; opened from a link there is not.
  const cameFromApp = useCanGoBack();
  // A host gets here from their table plan, a guest from the Week tab.
  const backLabel = ref?.role === 'host' ? 'Table plan' : 'Week';

  const retry = () => {
    setLoading(true);
    setLoadError(null);
    setAttempt((n) => n + 1);
  };

  if (!potluck) {
    return (
      <Screen>
        {cameFromApp ? <BackLink label={backLabel} fallback="/week" /> : <Wordmark size={22} />}
        {loading ? (
          <Busy label="Finding the table" />
        ) : (
          <>
            <View style={styles.title}>
              <H1>{notFound ? "I can't find that potluck" : 'The invitation did not load'}</H1>
              <Body tone="soft">
                {notFound ? 'Check the link with whoever sent it. A potluck is taken down 30 days after it is set up, or sooner if the host deletes it.' : (loadError ?? 'Something went wrong.')}
              </Body>
            </View>
            {notFound ? null : <SecondaryButton label="Try again" onPress={retry} />}
            {cameFromApp ? null : <TextLink label="Open Mom's Kitchen" onPress={() => router.replace('/')} />}
          </>
        )}
      </Screen>
    );
  }

  const host = potluck.hostName.trim();
  const open = openSlots(potluck);
  const selected = open.find((s) => s.id === picked) ?? open[0] ?? null;
  const isHost = ref?.role === 'host';

  // A spot claimed just now, or one this device claimed on an earlier visit.
  const mineId = claimedSlotId ?? ref?.slotId ?? null;
  const mine = mineId ? (potluck.slots.find((s) => s.id === mineId && s.claim) ?? null) : null;
  const myClaim = mine?.claim ?? null;

  const pick = (slotId: string) => {
    setPicked(slotId);
    setTurn(0);
    setError(null);
  };

  const decideForMe = async () => {
    if (!selected || suggesting) return;
    setSuggesting(true);
    setError(null);
    try {
      const idea = await api.potluckSuggest({ potluckId: potluck.id, slotId: selected.id, turn });
      setDish(idea.dish);
      setNote(idea.why);
      setTurn((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSuggesting(false);
    }
  };

  const claim = async () => {
    if (!selected || claiming) return;
    const what = dish.trim();
    const who = name.trim();
    setError(null);
    if (!what) {
      setNote(NOTES.empty);
      return;
    }
    if (!who) {
      setNote(`Tell me your name first, so ${host || 'the host'} knows who is bringing it.`);
      return;
    }
    setClaiming(true);
    // Made up here and kept on this device: it is what lets this guest take the claim back later.
    const token = newToken();
    try {
      const updated = await api.potluckClaim({ potluckId: potluck.id, slotId: selected.id, name: who, dish: what, token });
      setPotluck(updated);
      setClaimedSlotId(selected.id);
      if (note === NOTES.ask || note === NOTES.empty || note.startsWith('Tell me your name')) setNote(NOTES.done);
      remember({
        id: updated.id,
        occasion: updated.occasion,
        when: updated.when,
        role: ref?.role ?? 'guest',
        slotId: selected.id,
        token,
        createdAt: ref?.createdAt ?? updated.createdAt,
      });
    } catch (e) {
      setError(errorMessage(e));
      if (isApiError(e) && (e.code === 'slot_taken' || e.code === 'not_found')) {
        // Someone else got there first: show the table as it is now and let them pick again.
        setPicked(null);
        setTurn(0);
        try {
          setPotluck(await api.potluckGet(potluck.id));
        } catch {
          // Keep the old table; the message above already says what happened.
        }
      }
    } finally {
      setClaiming(false);
    }
  };

  const myToken = ref?.token ?? null;

  const release = async () => {
    if (!mine || !myToken || releasing) return;
    setReleasing(true);
    setError(null);
    try {
      const updated = await api.potluckRelease({ potluckId: potluck.id, slotId: mine.id, token: myToken });
      setPotluck(updated);
      setClaimedSlotId(null);
      setPicked(null);
      setDish('');
      setTurn(0);
      setNote("That's off the list. Pick something else if you like.");
      if (ref) remember({ ...ref, slotId: null, token: null });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setReleasing(false);
    }
  };

  const header = (
    <>
      {cameFromApp ? (
        <BackLink label={backLabel} fallback="/week" />
      ) : (
        <View style={styles.brand}>
          <Wordmark size={22} />
        </View>
      )}
      <View style={styles.title}>
        <H1>{host ? `${host} invited you to a potluck` : "You're invited to a potluck"}</H1>
        <Body tone="soft">{inviteLine(potluck)}</Body>
      </View>
    </>
  );

  // The foot of the page: the host's way back to the table, or a guest's way into the app.
  const hostLink = isHost ? (
    <TextLink
      label="Back to the host's view"
      size={14}
      align="center"
      style={styles.hostLink}
      onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/potluck/[id]', params: { id: potluck.id } }))}
    />
  ) : cameFromApp ? null : (
    <TextLink label="Open Mom's Kitchen" size={14} align="center" style={styles.hostLink} onPress={() => router.replace('/')} />
  );

  if (myClaim) {
    return (
      <Screen>
        {header}
        <Note live>{claimedSlotId ? note : NOTES.done}</Note>
        <View style={styles.confirm}>
          <Body weight="bold" accessibilityRole="text" accessibilityLiveRegion="polite">
            {`You're down for ${myClaim.dish}${myClaim.name ? `, ${myClaim.name}` : ''}. ${host || 'The host'} can see it.`}
          </Body>
          {myClaim.warning ? (
            <Small tone="warn" weight="bold">
              {myClaim.warning}
            </Small>
          ) : null}
          <SecondaryButton
            label={`Get the recipe for ${potluck.people}`}
            onPress={() => router.push({ pathname: '/cook', params: { dish: myClaim.dish, servings: String(potluck.people) } })}
          />
          {myToken ? (
            <TextLink
              label="I can't bring this after all"
              size={14}
              disabled={releasing}
              accessibilityHint="Takes your dish off the list and opens the spot again"
              onPress={() => void release()}
            />
          ) : null}
          {error ? <Small tone="warn">{error}</Small> : null}
        </View>
        {hostLink}
      </Screen>
    );
  }

  if (!selected) {
    return (
      <Screen>
        {header}
        <Note>{`Every spot is taken, so the table is covered. Just bring yourself${host ? `, and tell ${host} you're coming` : ''}.`}</Note>
        {hostLink}
      </Screen>
    );
  }

  return (
    <Screen>
      {header}

      <Field label="Your name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="given-name" returnKeyType="next" maxLength={40} />

      <H2 boxStyle={styles.sectionTitle}>Pick an open spot</H2>
      <View accessibilityRole="radiogroup" accessibilityLabel="Open spots" style={styles.spots}>
        {/* One choice for each kind: two open mains are the same thing to a guest. */}
        {open.filter((slot, i) => open.findIndex((s) => s.kind === slot.kind) === i).map((slot) => (
          <Chip
            key={slot.id}
            role="radio"
            label={SLOT_LABEL[slot.kind]}
            accessibilityLabel={spotLabel(slot, open)}
            selected={slot.kind === selected.kind}
            onPress={() => pick(slot.id)}
            style={styles.spot}
          />
        ))}
      </View>
      <Small style={styles.hint}>{slotHint(potluck, selected)}</Small>

      <Field
        label="What will you bring"
        value={dish}
        onChangeText={(text) => {
          setDish(text);
          // What I said was about my own suggestion, so it goes when the dish changes.
          if (turn > 0 && note !== NOTES.empty) setNote(NOTES.ask);
        }}
        placeholder="e.g. veggie chili"
        autoCapitalize="sentences"
        returnKeyType="done"
        maxLength={80}
      />

      <SecondaryButton
        label="Decide for me"
        onPress={decideForMe}
        loading={suggesting}
        accessibilityHint="Suggests a dish that fits the spot and everyone's diets"
      />

      <Note live>{note}</Note>

      {error ? <Small tone="warn">{error}</Small> : null}

      <PrimaryButton label="I'll bring this" onPress={claim} loading={claiming} />

      {hostLink}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { height: 30, justifyContent: 'center' },
  title: { gap: 6 },
  sectionTitle: { marginTop: 8 },
  spots: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  // Three to a row, as in a 3-column grid.
  spot: { flexBasis: '48%', flexGrow: 1, paddingHorizontal: 8 },
  hint: { marginTop: -6 },
  confirm: { gap: 12 },
  hostLink: { marginTop: 'auto' },
});
