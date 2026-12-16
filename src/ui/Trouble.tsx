import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { PrimaryButton } from './buttons';
import { Card } from './Card';
import { NavRow } from './rows';
import { H2, Note, Small } from './text';

export interface TroubleBodyProps {
  /** Run the failed call again. */
  onRetry: () => void;
  retrying?: boolean;
  /** Shown under the button when the retry failed too. */
  stillFailing?: string | null;
}

/**
 * The "Something went wrong" content (Trouble screen): a calm note, Try again, and the parts of
 * the app that work without the server. The screen supplies its own back link, title and lead.
 */
export function TroubleBody({ onRetry, retrying, stillFailing }: TroubleBodyProps) {
  return (
    <>
      <Note>Give me a minute, love. I&apos;m not going anywhere.</Note>
      <View style={styles.retry}>
        <PrimaryButton label="Try again" onPress={onRetry} loading={retrying} />
        {stillFailing ? (
          <Small tone="ember" accessibilityLiveRegion="polite">
            {stillFailing}
          </Small>
        ) : null}
      </View>
      <H2 boxStyle={styles.head}>Still on your phone</H2>
      <Card divided>
        <NavRow title="Your fridge list" sub="What you told me you have at home" onPress={() => router.dismissTo('/fridge')} />
        <NavRow title="Your week" sub="What you cooked and where you ate out" onPress={() => router.dismissTo('/week')} />
      </Card>
      <Small>It is usually the connection or a busy server. Your preferences, fridge list and week log are on your phone, so nothing is lost.</Small>
    </>
  );
}

const styles = StyleSheet.create({
  retry: { gap: spacing.sm },
  head: { marginTop: spacing.xs },
});
