import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { goHome } from '@/nav/go';
import { useOnboarding } from '@/state';
import { spacing } from '@/theme';
import { Body, Card, CardRow, H1, Icon, Note, PrimaryButton, Screen, Small, TextLink, Wordmark, type IconName } from '@/ui';

const POINTS: readonly { icon: IconName; text: string }[] = [
  { icon: 'decide', text: 'I pick your lunch or dinner, then help you cook it or eat out.' },
  { icon: 'fridge', text: "Tell me what is in your fridge and I'll cook from that." },
  { icon: 'cloche', text: "Planning a potluck? Send one link and I'll sort out who brings what." },
];

/** First launch (and "See the welcome screens again" on About). */
export default function WelcomeScreen() {
  const { setOnboarded } = useOnboarding();

  const beenHere = () => {
    setOnboarded(true);
    goHome();
  };

  return (
    <Screen>
      <View style={styles.mark}>
        <Wordmark size={40} mark />
      </View>

      <H1>I&apos;ll decide what you eat</H1>

      <Card divided>
        {POINTS.map((p) => (
          <CardRow key={p.icon} align="flex-start" style={styles.point}>
            <Icon name={p.icon} size={24} />
            <Body style={styles.pointText}>{p.text}</Body>
          </CardRow>
        ))}
      </Card>

      <Note>Come in and sit down. I&apos;ll take it from here.</Note>

      <Small>Free to use. This is a hobby project that only tries to cover its own costs.</Small>

      <PrimaryButton label="Get started" onPress={() => router.push('/setup')} accessibilityHint="A few questions about what you eat" />
      <TextLink label="I've been here before" size={14} align="center" onPress={beenHere} accessibilityHint="Skips straight to deciding" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  mark: { minHeight: 60, justifyContent: 'center', marginTop: spacing.lg },
  point: { paddingVertical: 14 },
  pointText: { flex: 1, minWidth: 0 },
});
