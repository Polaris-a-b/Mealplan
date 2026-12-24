import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { capitalize, dayKey, dollars, numberWord, weekdayShort, wholeDollars, type LogEntry, type PotluckRef } from '@/data';
import { useLog, usePotlucks, type WeekSummary } from '@/state';
import { colors, type } from '@/theme';
import { Body, Card, CardRow, H1, H2, Icon, Note, PrimaryButton, RowTitle, Screen, Small, Tag, TextLink } from '@/ui';

/** The cook's one line on the week, e.g. "Five meals this week. You cooked three of them and kept about $48 in your pocket." */
function summaryLine({ meals, cooked, saved }: WeekSummary): string {
  if (meals === 0) return 'Nothing in the log yet. Let me pick something and we can start one.';
  const count = meals === 1 ? 'One meal this week.' : `${capitalize(numberWord(meals))} meals this week.`;
  if (cooked === 0) return `${count} You ate out for ${meals === 1 ? 'it' : 'all of them'}. Let's cook the next one.`;
  const share = meals === 1 ? 'it' : cooked === meals ? (meals === 2 ? 'both of them' : 'all of them') : `${numberWord(cooked)} of them`;
  const kept = Math.round(saved);
  return kept > 0 ? `${count} You cooked ${share} and kept about ${wholeDollars(kept)} in your pocket.` : `${count} You cooked ${share}.`;
}

/** The small line under a logged dish: where or when, then what it cost. */
function detailLine(entry: LogEntry, today: string): string {
  const parts: string[] = [];
  if (entry.how === 'ate-out' && entry.place) parts.push(entry.place);
  else if (entry.day === today) parts.push(entry.meal === 'dinner' ? 'Tonight' : 'Today');
  if (entry.cost > 0) parts.push(entry.how === 'cooked' ? dollars(entry.cost) : wholeDollars(entry.cost));
  return parts.join(' · ');
}

function LogRow({ entry, today }: { entry: LogEntry; today: string }) {
  const detail = detailLine(entry, today);
  const tag = entry.how === 'cooked' ? 'Cooked' : 'Ate out';
  return (
    <CardRow minHeight={76} style={styles.log}>
      <View style={styles.day}>
        <Text style={type.figure}>{weekdayShort(entry.day)}</Text>
        <Text style={type.caption}>{entry.meal}</Text>
      </View>
      <View style={styles.rowText}>
        <RowTitle>{entry.dish}</RowTitle>
        {detail ? <Small>{detail}</Small> : null}
      </View>
      <Tag label={tag} variant={entry.how === 'cooked' ? 'have' : 'buy'} style={styles.tag} />
    </CardRow>
  );
}

function openPotluck(ref: PotluckRef) {
  if (ref.role === 'host') router.push({ pathname: '/potluck/[id]', params: { id: ref.id } });
  else router.push({ pathname: '/p/[id]', params: { id: ref.id } });
}

export default function WeekScreen() {
  const { week, summary } = useLog();
  const { potlucks } = usePotlucks();
  const today = dayKey();

  return (
    <Screen tab gap={20}>
      <View style={styles.title}>
        <H1>This week&apos;s log</H1>
        <Body tone="soft">I remember what you ate, so you don&apos;t get pasta five nights running.</Body>
      </View>

      <Note>{summaryLine(summary)}</Note>

      {week.length > 0 ? (
        <Card divided>
          {week.map((entry) => (
            <LogRow key={entry.id} entry={entry} today={today} />
          ))}
        </Card>
      ) : (
        <Small>When you cook something or go out for it, I&apos;ll write it down here.</Small>
      )}

      <PrimaryButton label="Decide the next one" onPress={() => router.navigate('/')} />

      <View style={styles.potlucks}>
        {potlucks.length > 0 ? (
          <>
            <H2>Your potlucks</H2>
            <Card divided>
              {potlucks.map((ref) => (
                <CardRow
                  key={ref.id}
                  onPress={() => openPotluck(ref)}
                  accessibilityLabel={`${ref.occasion}${ref.when ? `, ${ref.when}` : ''}. ${ref.role === 'host' ? 'You are hosting' : 'You are bringing something'}.`}
                  accessibilityHint="Opens the table"
                >
                  <View style={styles.rowText}>
                    <RowTitle>{ref.occasion}</RowTitle>
                    <Small>{[ref.when, ref.role === 'host' ? 'You are hosting' : 'You are bringing something'].filter(Boolean).join(' · ')}</Small>
                  </View>
                  <Icon name="forward" size={18} color={colors.inkSoft} />
                </CardRow>
              ))}
            </Card>
          </>
        ) : null}
        <TextLink label="Set up a potluck" align="center" size={16} onPress={() => router.push('/potluck/new')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
  log: { paddingVertical: 0, paddingLeft: 0, gap: 10, alignItems: 'stretch' },
  day: { width: 66, paddingLeft: 10, justifyContent: 'center', backgroundColor: colors.key },
  rowText: { flex: 1, minWidth: 0, gap: 2, justifyContent: 'center' },
  tag: { alignSelf: 'center' },
  potlucks: { gap: 12 },
});
