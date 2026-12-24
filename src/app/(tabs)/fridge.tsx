import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api, errorMessage, isMock, type FridgeIdea } from '@/data';
import { useFridge, usePrefs } from '@/state';
import { Body, Busy, Card, CardRow, Field, H1, H2, PrimaryButton, RowTitle, Screen, SecondaryButton, Small, StockTile, Tag } from '@/ui';

const IDEA_LIMIT = 3;
/**
 * Wait for the list to settle before asking, so adding three things is one request. On the real
 * backend every new list is a paid call, so the wait is longer there.
 */
const SETTLE_MS = isMock ? 350 : 1200;

interface IdeasResult {
  key: string;
  ideas: FridgeIdea[];
  error: string | null;
}

const buyLabel = (idea: FridgeIdea): string => (idea.missing.length === 0 ? 'Nothing to buy' : `Buy ${idea.missing.length}`);

export default function FridgeScreen() {
  const { items, add, remove } = useFridge();
  const { taste } = usePrefs();
  // Tabs stay mounted: only ask while this one is on screen, so editing You never costs a call.
  const focused = useIsFocused();

  const [draft, setDraft] = useState('');
  const [attempt, setAttempt] = useState(0);
  /** The last answer, stamped with the request it answers; an older stamp means we are still waiting. */
  const [result, setResult] = useState<IdeasResult | null>(null);

  const request = JSON.stringify({ fridge: items, taste });
  const key = `${request}#${attempt}`;
  const empty = items.length === 0;

  const answeredKey = result?.key ?? null;

  useEffect(() => {
    // Nothing to ask, not looking, or this exact question is already answered.
    if (empty || !focused || answeredKey === key) return;
    let alive = true;
    const timer = setTimeout(() => {
      const req = JSON.parse(request) as Pick<Parameters<typeof api.fridgeIdeas>[0], 'fridge' | 'taste'>;
      api
        .fridgeIdeas({ ...req, limit: IDEA_LIMIT })
        .then((ideas) => {
          if (alive) setResult({ key, ideas, error: null });
        })
        .catch((e: unknown) => {
          if (alive) setResult({ key, ideas: [], error: errorMessage(e) });
        });
    }, SETTLE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [empty, focused, answeredKey, request, key]);

  const settled = result != null && result.key === key;
  const ideas = empty ? [] : (result?.ideas ?? []);
  const error = settled ? result.error : null;

  const submit = () => {
    add(draft);
    setDraft('');
  };

  const openIdea = (idea: FridgeIdea) => {
    // Passed in the link, not stored as the current dish, so today's pick stays as it was.
    const { name, costs } = idea.dish;
    router.push({ pathname: '/cook', params: { dish: name, from: 'fridge', cook: String(costs.cook), out: String(costs.out) } });
  };

  return (
    <Screen tab gap={18}>
      <View style={styles.title}>
        <H1>What&apos;s in the fridge?</H1>
        <Body tone="soft">Tell me what you&apos;ve got and I&apos;ll make it work.</Body>
      </View>

      <View style={styles.addRow}>
        <Field
          label="Add an ingredient"
          hideLabel
          value={draft}
          onChangeText={setDraft}
          placeholder="half an onion, tofu…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={submit}
          style={styles.addField}
        />
        <SecondaryButton label="Add" compact onPress={submit} accessibilityLabel="Add to the fridge" />
      </View>

      {empty ? (
        <Small>Nothing in here yet. Add what you have, even if it&apos;s not much.</Small>
      ) : (
        <View style={styles.chips}>
          {items.map((item) => (
            <StockTile key={item} label={item} onRemove={() => remove(item)} />
          ))}
        </View>
      )}

      <View style={styles.ideas}>
        <H2>You could make</H2>
        {empty ? (
          <Small>Once I know what you have, I&apos;ll list what it makes, with the shortest shopping list first.</Small>
        ) : error ? (
          <View style={styles.retry}>
            <Small tone="warn">{error}</Small>
            <SecondaryButton label="Try again" onPress={() => setAttempt((n) => n + 1)} />
          </View>
        ) : ideas.length > 0 ? (
          <>
            <Card divided>
              {ideas.map((idea) => (
                <CardRow
                  key={idea.id}
                  onPress={() => openIdea(idea)}
                  accessibilityLabel={`${idea.name}. Uses ${idea.uses.length} of yours, ${idea.minutes} minutes. ${buyLabel(idea)}.`}
                  accessibilityHint="Opens the recipe"
                >
                  <View style={styles.rowText}>
                    <RowTitle>{idea.name}</RowTitle>
                    <Small>{`Uses ${idea.uses.length} of yours · ${idea.minutes} min`}</Small>
                  </View>
                  <Tag label={buyLabel(idea)} variant={idea.missing.length === 0 ? 'have' : 'buy'} />
                </CardRow>
              ))}
            </Card>
            {settled ? null : <Busy label="Looking again." />}
          </>
        ) : settled ? (
          <Small>Nothing I know uses that yet. Add a little more, or let me invent something.</Small>
        ) : (
          <Busy label="Seeing what that makes." />
        )}
      </View>

      <PrimaryButton
        label="Invent something from only this"
        disabled={empty}
        onPress={() => router.push({ pathname: '/cook', params: { invent: '1' } })}
        accessibilityHint="I write a recipe that uses only what is in your fridge"
        style={styles.invent}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  addField: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  ideas: { gap: 12, marginTop: 8 },
  retry: { gap: 12 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  invent: { marginTop: 4 },
});
