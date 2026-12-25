import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { capitalize, FREE_DAILY_PICKS, numberWord, PRICE_LABEL } from '@/data';
import { useUsage } from '@/state';
import { bodyFamily, spacing, type } from '@/theme';
import { BackLink, Body, Card, H1, Label, Note, PrimaryButton, Screen, SecondaryButton, Small, TextLink } from '@/ui';

type From = 'you' | 'capped' | 'eat-out' | 'dish';

const BACK: Record<From, { label: string; href: Href }> = {
  you: { label: 'You', href: '/you' },
  capped: { label: 'Decide', href: '/' },
  'eat-out': { label: 'Eat out', href: '/eat-out' },
  dish: { label: 'The pick', href: '/dish' },
};

function Compare({ free, supporter }: { free: string; supporter: string }) {
  return (
    <>
      <View style={styles.compareRow} accessible accessibilityLabel={`Free: ${free}`}>
        <Text style={type.body}>Free</Text>
        <Text style={[type.body, styles.value]}>{free}</Text>
      </View>
      <View style={styles.compareRow} accessible accessibilityLabel={`Supporter: ${supporter}`}>
        <Text style={type.body}>Supporter</Text>
        <Text style={[type.body, styles.value]}>{supporter}</Text>
      </View>
    </>
  );
}

/** The plan comparison and "Chip in". Payments are not connected: chipping in flips the demo plan. */
export default function SupporterScreen() {
  const params = useLocalSearchParams<{ from?: string }>();
  const from: From = params.from === 'capped' || params.from === 'eat-out' || params.from === 'dish' ? params.from : 'you';
  const back = BACK[from];
  const { isSupporter, setPlan } = useUsage();

  /** What happened after a press: null before, else the sentence to show. */
  const [outcome, setOutcome] = useState<{ thanked: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chipIn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const switched = await setPlan('supporter');
      setOutcome(
        switched
          ? { thanked: true, text: 'Thank you. Nothing was charged: payments are not connected in this demo.' }
          : { thanked: false, text: 'Payments are not connected yet, so nothing was charged and nothing changed.' },
      );
    } catch {
      setError('I could not do that just now. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  };

  const backToFree = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await setPlan('free');
      setOutcome(null);
    } catch {
      setError('I could not do that just now. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace(back.href));
  const done = outcome != null || isSupporter;
  const doneText = outcome?.text ?? 'You are a supporter. Thank you. Nothing was charged: payments are not connected in this demo.';

  return (
    <Screen>
      <BackLink label={back.label} fallback={back.href} />

      <H1>Chip in for the kitchen</H1>
      <Body tone="soft">
        Mom&apos;s Kitchen is a hobby project. Every pick and every restaurant lookup costs real money to run. The supporter plan exists to cover
        that, nothing more.
      </Body>

      <Card divided>
        <View style={styles.section}>
          <Label style={styles.sectionLabel}>Picks a day</Label>
          <Compare free={String(FREE_DAILY_PICKS)} supporter="No limit" />
        </View>
        <View style={styles.section}>
          <Label style={styles.sectionLabel}>Recipes, fridge ideas, week log, potlucks</Label>
          <Body weight="bold">Free for everyone</Body>
        </View>
        <View style={styles.section}>
          <Label style={styles.sectionLabel}>Eating out</Label>
          <Compare free="Open in maps" supporter="Ranked list in the app" />
          <Small>Filters for budget, distance and open now.</Small>
        </View>
        {PRICE_LABEL ? (
          <View style={styles.section}>
            <Text style={[type.rowTitle, styles.price]}>{`${PRICE_LABEL} a month. Stop any time.`}</Text>
          </View>
        ) : null}
      </Card>

      <Note>Only chip in if I&apos;ve earned it. Free stays free.</Note>

      {done ? (
        <View style={styles.block}>
          <Body weight="bold" accessibilityLiveRegion="polite" aria-live="polite">
            {doneText}
          </Body>
          {from === 'eat-out' && (outcome?.thanked ?? isSupporter) ? (
            <PrimaryButton label="See the ranked list" onPress={leave} />
          ) : null}
          <SecondaryButton label="Back to deciding" onPress={() => router.dismissTo('/')} />
          {isSupporter ? (
            <TextLink
              label="Go back to the free plan"
              size={14}
              align="center"
              disabled={busy}
              accessibilityHint={`${capitalize(numberWord(FREE_DAILY_PICKS))} picks a day, and eating out opens your maps app`}
              onPress={() => void backToFree()}
            />
          ) : null}
        </View>
      ) : (
        <View style={styles.chipIn}>
          <PrimaryButton label="Chip in" onPress={() => void chipIn()} loading={busy} accessibilityHint="Payments are not connected in this demo. Nothing is charged." />
          <TextLink label="Not now" size={14} align="center" onPress={leave} />
        </View>
      )}

      {error ? (
        <Small tone="warn" accessibilityLiveRegion="polite">
          {error}
        </Small>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: 14, paddingHorizontal: 16, gap: 4 },
  sectionLabel: { marginBottom: 2 },
  compareRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.md },
  value: { fontFamily: bodyFamily('bold'), textAlign: 'right', flexShrink: 1 },
  price: { fontSize: 17, lineHeight: 22 },
  chipIn: { gap: spacing.xs },
  block: { gap: spacing.md },
});
