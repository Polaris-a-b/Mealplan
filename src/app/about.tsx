import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CONTACT_EMAIL } from '@/data';
import { useResetAll } from '@/state';
import { bodyFamily, colors, spacing, type } from '@/theme';
import { BackLink, Body, Card, H1, H2, Screen, SecondaryButton, Small, TextLink } from '@/ui';

const KEPT = [
  'Your preferences, fridge list and week log stay on your phone.',
  'Picks and recipes are made by an AI model through our server.',
  'Your location is used only when you eat out, and it is not stored.',
  'Potluck pages hold the names and dishes guests type. They expire after the date.',
] as const;

type Step = 'idle' | 'confirm' | 'working' | 'done';

/** About and privacy, from You. "Delete everything" asks first, in the page, and really wipes. */
export default function AboutScreen() {
  const resetAll = useResetAll();
  const [step, setStep] = useState<Step>('idle');

  const wipe = async () => {
    setStep('working');
    await resetAll();
    setStep('done');
  };

  return (
    <Screen>
      <BackLink label="You" fallback="/you" />

      <View style={styles.title}>
        <H1>About Mom&apos;s Kitchen</H1>
        <Body tone="soft">A hobby project that decides what you eat. It only wants to cover its costs.</Body>
      </View>

      <H2>What I keep</H2>
      <Card divided>
        {KEPT.map((line) => (
          <Body key={line} style={styles.kept}>
            {line}
          </Body>
        ))}
      </Card>

      <H2>Your data</H2>
      <View style={styles.block} aria-live="polite" accessibilityLiveRegion="polite">
        {step === 'idle' ? (
          <>
            <Body tone="soft">This clears your preferences, fridge list and week log from this phone.</Body>
            <SecondaryButton label="Delete everything on this phone" onPress={() => setStep('confirm')} accessibilityHint="Asks you to confirm first" />
          </>
        ) : step === 'done' ? (
          <View style={styles.done}>
            <Body weight="bold">Done. It&apos;s a clean kitchen.</Body>
            <TextLink label="Start over" size={14} onPress={() => router.replace('/welcome')} accessibilityHint="Opens the welcome screens" />
          </View>
        ) : (
          <>
            <Body weight="bold">Delete everything on this phone? It can&apos;t be undone.</Body>
            <View style={styles.confirmRow}>
              <SecondaryButton label="Yes, delete it" loading={step === 'working'} onPress={() => void wipe()} style={styles.flex} />
              <SecondaryButton label="Keep it" disabled={step === 'working'} onPress={() => setStep('idle')} style={styles.flex} />
            </View>
          </>
        )}
      </View>

      {CONTACT_EMAIL ? (
        <>
          <H2>Say hello</H2>
          <Body tone="soft">
            {'Found something wrong, or have an idea? Write to '}
            <Text selectable style={[type.body, styles.email]}>
              {CONTACT_EMAIL}
            </Text>
          </Body>
        </>
      ) : null}

      <TextLink label="See the welcome screens again" size={14} onPress={() => router.push('/welcome')} />
      <Small>Version 1.0 demo</Small>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
  kept: { paddingVertical: 12, paddingHorizontal: 16 },
  block: { gap: spacing.md },
  done: { gap: spacing.xs },
  confirmRow: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  email: { fontFamily: bodyFamily('extraBold'), color: colors.link },
});
