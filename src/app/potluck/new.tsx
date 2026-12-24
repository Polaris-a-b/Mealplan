import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  api,
  errorMessage,
  planNote,
  POTLUCK_DIETS,
  POTLUCK_MAX_PEOPLE,
  POTLUCK_MIN_PEOPLE,
  SLOT_KINDS,
  SLOT_LABEL_PLURAL,
  slotCounts,
  type PotluckDiet,
} from '@/data';
import { usePotlucks, usePrefs } from '@/state';
import { BackLink, Body, Card, CardRow, Chip, Field, H1, H2, Label, Note, PrimaryButton, Screen, Small, Stepper } from '@/ui';

const DEFAULT_PEOPLE = 8;

export default function PotluckNewScreen() {
  // Opened from Decide ('Planning a potluck') or from Week; the back link names the real screen.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromDecide = from === 'decide';
  const { prefs, setPrefs } = usePrefs();
  const { remember } = usePotlucks();

  const [occasion, setOccasion] = useState('');
  const [when, setWhen] = useState('');
  const [people, setPeople] = useState(DEFAULT_PEOPLE);
  const [diets, setDiets] = useState<PotluckDiet[]>([]);
  // The guest page says "<host> invited you", so ask for a name only when we do not have one.
  const [askName] = useState(() => !prefs.name.trim());
  const [hostName, setHostName] = useState(prefs.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counts = slotCounts(people);

  const toggleDiet = (diet: PotluckDiet) => setDiets((list) => (list.includes(diet) ? list.filter((d) => d !== diet) : [...list, diet]));

  const create = async () => {
    if (busy) return;
    if (!occasion.trim()) {
      setError('Tell me what the occasion is first.');
      return;
    }
    if (!when.trim()) {
      setError('Tell me when it is first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const host = hostName.trim();
      const potluck = await api.potluckCreate({ occasion: occasion.trim(), when: when.trim(), people, diets, hostName: host });
      if (askName && host) setPrefs({ name: host });
      remember({ id: potluck.id, occasion: potluck.occasion, when: potluck.when, role: 'host', slotId: null, createdAt: potluck.createdAt });
      router.replace({ pathname: '/potluck/[id]', params: { id: potluck.id, ...(fromDecide ? { from: 'decide' } : {}) } });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      {fromDecide ? <BackLink label="Decide" fallback="/" /> : <BackLink label="Week" fallback="/week" />}

      <View style={styles.title}>
        <H1>Set up a potluck</H1>
        <Body tone="soft">{"Tell me the basics. I'll plan the table."}</Body>
      </View>

      <Field
        label="What's the occasion"
        value={occasion}
        onChangeText={(text) => {
          setOccasion(text);
          setError(null);
        }}
        placeholder="e.g. Sunday potluck at Maya's"
        autoCapitalize="sentences"
        returnKeyType="next"
        maxLength={80}
      />

      <Field label="When" value={when} onChangeText={(text) => {
          setWhen(text);
          setError(null);
        }} placeholder="e.g. Sunday, 6:00 pm" autoCapitalize="sentences" returnKeyType="done" maxLength={60} />

      {askName ? (
        <Field label="Your name" value={hostName} onChangeText={setHostName} autoCapitalize="words" autoComplete="given-name" returnKeyType="done" maxLength={40} />
      ) : null}

      <View accessibilityRole="none" accessibilityLabel="How many people" style={styles.peopleRow}>
        <Label>How many people</Label>
        <Stepper
          large
          value={people}
          onChange={setPeople}
          min={POTLUCK_MIN_PEOPLE}
          max={POTLUCK_MAX_PEOPLE}
          decrementLabel="Fewer people"
          incrementLabel="More people"
        />
      </View>

      <View style={styles.group}>
        <Label>Anyone with a diet or allergy</Label>
        <View style={styles.chips}>
          {POTLUCK_DIETS.map((diet) => (
            <Chip key={diet} label={diet} selected={diets.includes(diet)} onPress={() => toggleDiet(diet)} />
          ))}
        </View>
      </View>

      <H2 boxStyle={styles.sectionTitle}>What the table needs</H2>
      <Card divided accessibilityLabel="What the table needs">
        {SLOT_KINDS.map((kind) => (
          <CardRow key={kind} accessibilityLabel={`${SLOT_LABEL_PLURAL[kind]}, ${counts[kind]}`}>
            <Body weight="medium" style={styles.flex}>
              {SLOT_LABEL_PLURAL[kind]}
            </Body>
            <Body weight="extraBold">{counts[kind]}</Body>
          </CardRow>
        ))}
      </Card>

      <Note live>{planNote(people)}</Note>

      {error ? <Small tone="warn">{error}</Small> : null}

      <PrimaryButton label="Create and get the link" onPress={create} loading={busy} style={styles.submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
  flex: { flex: 1 },
  peopleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  group: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  sectionTitle: { marginTop: 8, marginBottom: -4 },
  submit: { marginTop: 'auto' },
});
