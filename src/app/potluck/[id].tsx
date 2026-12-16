import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';

import {
  api,
  errorMessage,
  isApiError,
  joinNice,
  numberWord,
  openSlots,
  potluckShareLabel,
  potluckShareUrl,
  SLOT_KINDS,
  SLOT_LABEL,
  SLOT_LABEL_PLURAL,
  tableNote,
  takenCount,
  whenLine,
  type Potluck,
} from '@/data';
import { usePotlucks } from '@/state';
import { bodyFamily, borders, colors, radii, type } from '@/theme';
import { BackLink, Body, Busy, Card, CardRow, copyText, H1, H2, Label, ManualCopy, Note, PrimaryButton, RowTitle, Screen, SecondaryButton, Small, Tag, TextLink } from '@/ui';

type Nudge = 'idle' | 'sent' | 'copied';

/**
 * The share sheet is used on iOS and Android only. On the web the nudge is copied instead: the
 * Web Share API is refused in a sandboxed frame and missing from many desktop browsers.
 */
const canShare = (): boolean => Platform.OS !== 'web';

/** What the host sends to the group: what is still needed, and the link. */
function nudgeMessage(p: Potluck, url: string): string {
  const open = openSlots(p);
  if (!open.length) return `${p.occasion}, ${p.when}. Every spot is taken. Here is who is bringing what: ${url}`;
  const needs = SLOT_KINDS.flatMap((kind) => {
    const n = open.filter((s) => s.kind === kind).length;
    if (!n) return [];
    if (kind === 'drinks') return ['drinks'];
    return [n > 1 ? `${numberWord(n)} ${SLOT_LABEL_PLURAL[kind].toLowerCase()}` : `a ${SLOT_LABEL[kind].toLowerCase()}`];
  });
  return `${p.occasion}, ${p.when}. We still need ${joinNice(needs)}. Pick a spot here: ${url}`;
}

export default function PotluckTableScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  // Set-up replaces itself with this table, so back goes to whatever opened set-up.
  const backLink = from === 'decide' ? <BackLink label="Decide" fallback="/" /> : <BackLink label="Week" fallback="/week" />;
  const [potluck, setPotluck] = useState<Potluck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nudge, setNudge] = useState<Nudge>('idle');
  const [shareError, setShareError] = useState<string | null>(null);
  /** Text the clipboard refused, shown in full so it can be copied by hand. */
  const [manual, setManual] = useState<{ label: string; text: string } | null>(null);
  /** The slot being cleared, 'potluck' while deleting, or null. */
  const [working, setWorking] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(
    async (isAlive: () => boolean = () => true) => {
      setLoading(true);
      setError(null);
      try {
        const p = await api.potluckGet(id);
        if (!isAlive()) return;
        setPotluck(p);
        setNotFound(false);
      } catch (e) {
        if (!isAlive()) return;
        setNotFound(isApiError(e) && e.code === 'not_found');
        setError(errorMessage(e));
      } finally {
        if (isAlive()) setLoading(false);
      }
    },
    [id],
  );

  // Reload whenever the screen comes back into view, so a claim made on the guest page shows up.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void load(() => alive);
      return () => {
        alive = false;
      };
    }, [load]),
  );

  // A potluck that is gone (expired, or deleted) comes off the list on the Week tab too.
  const { find, forget } = usePotlucks();
  const remembered = find(id) != null;
  useEffect(() => {
    if (notFound && remembered) forget(id);
    // `forget` is a new function each render; the flags are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notFound, remembered, id]);

  if (!potluck) {
    return (
      <Screen>
        {backLink}
        {loading ? (
          <Busy label="Laying out the table" />
        ) : (
          <>
            <H1>{notFound ? "I can't find that potluck" : 'The table plan did not load'}</H1>
            <Small tone="ember">{error ?? 'Something went wrong.'}</Small>
            {notFound ? (
              <SecondaryButton label="Set up a new one" onPress={() => router.replace('/potluck/new')} />
            ) : (
              <SecondaryButton label="Try again" onPress={() => void load()} />
            )}
          </>
        )}
      </Screen>
    );
  }

  const url = potluckShareUrl(potluck.id);
  const taken = takenCount(potluck);

  // Both handlers start the clipboard write before anything else, while the press is still
  // "the click": browsers refuse a write that comes later, and a sandboxed frame may refuse it anyway.
  const copyLink = async () => {
    const copying = copyText(url);
    setShareError(null);
    setManual(null);
    if (await copying) setCopied(true);
    else setManual({ label: "I couldn't copy it from here. Select the link and copy it yourself:", text: url });
  };

  const nudgeGroup = async () => {
    const message = nudgeMessage(potluck, url);
    if (!canShare()) {
      const copying = copyText(message);
      setShareError(null);
      setManual(null);
      if (await copying) setNudge('copied');
      else setManual({ label: "I couldn't copy it from here. Select this and send it to the group yourself:", text: message });
      return;
    }
    setShareError(null);
    setManual(null);
    try {
      const result = await Share.share({ message });
      if (result.action !== Share.dismissedAction) setNudge('sent');
    } catch {
      setShareError("I couldn't open the share sheet. Copy the link and send it yourself.");
    }
  };

  const removeClaim = async (slotId: string) => {
    if (working) return;
    setWorking(slotId);
    setEditError(null);
    try {
      setPotluck(await api.potluckRemoveClaim({ potluckId: potluck.id, slotId }));
    } catch (e) {
      setEditError(errorMessage(e));
    } finally {
      setWorking(null);
    }
  };

  const deletePotluck = async () => {
    if (working) return;
    setWorking('potluck');
    setEditError(null);
    try {
      await api.potluckDelete(potluck.id);
      forget(potluck.id);
      if (router.canGoBack()) router.back();
      else router.replace('/week');
    } catch (e) {
      setEditError(errorMessage(e));
      setWorking(null);
    }
  };

  const nudgeLabel = nudge === 'sent' ? 'Reminder sent' : nudge === 'copied' ? 'Reminder copied' : 'Nudge the group';

  return (
    <Screen>
      {backLink}

      <View style={styles.title}>
        <H1>{potluck.occasion}</H1>
        <Body tone="soft">{whenLine(potluck)}</Body>
      </View>

      <View style={styles.title}>
        <Label>Send this to your guests</Label>
        <View style={styles.shareRow}>
          <View accessible accessibilityLabel={`Link for guests: ${url}`} style={styles.linkBox}>
            <Text numberOfLines={1} ellipsizeMode="tail" selectable style={[type.small, styles.linkText]}>
              {potluckShareLabel(potluck.id)}
            </Text>
          </View>
          <SecondaryButton
            label={copied ? 'Copied' : 'Copy link'}
            onPress={copyLink}
            accessibilityLabel={copied ? 'Link copied' : 'Copy link'}
            style={styles.copy}
          />
        </View>
        {shareError ? <Small tone="ember">{shareError}</Small> : null}
        {manual && manual.text === url ? <ManualCopy label={manual.label} text={manual.text} /> : null}
      </View>

      <Note live>{potluck.note || tableNote(potluck)}</Note>

      <H2 boxStyle={styles.sectionTitle}>{"Who's bringing what"}</H2>

      <Card divided>
        {potluck.slots.map((slot) => {
          const claim = slot.claim;
          const kind = SLOT_LABEL[slot.kind];
          const spoken = claim ? `${claim.dish}, ${kind}, ${claim.name}, taken${claim.warning ? `. ${claim.warning}` : ''}` : `${kind}, still open`;
          return (
            <CardRow key={slot.id} align="flex-start">
              <View accessible accessibilityLabel={spoken} style={styles.slotText}>
                <RowTitle>{claim ? claim.dish : 'Still open'}</RowTitle>
                <Small>{claim ? `${kind} · ${claim.name}` : kind}</Small>
                {claim?.warning ? (
                  <Small tone="ember" weight="bold">
                    {claim.warning}
                  </Small>
                ) : null}
              </View>
              <View style={styles.slotSide}>
                <Tag label={claim ? 'Taken' : 'Open'} variant={claim ? 'have' : 'buy'} />
                {claim ? (
                  <TextLink
                    label={working === slot.id ? 'Clearing' : 'Clear'}
                    size={14}
                    align="flex-end"
                    disabled={working != null}
                    accessibilityLabel={`Clear ${claim.name}'s ${claim.dish}`}
                    accessibilityHint="Takes it off the list and opens the spot again"
                    onPress={() => void removeClaim(slot.id)}
                  />
                ) : null}
              </View>
            </CardRow>
          );
        })}
      </Card>

      <View style={styles.tallyRow}>
        <Body tone="soft" style={styles.flex}>{`${taken} of ${potluck.slots.length} spots taken.`}</Body>
        {loading ? <Busy label="Checking" /> : <TextLink label="Check again" size={14} onPress={() => void load()} accessibilityHint="Reloads the table plan" />}
      </View>
      {error ? <Small tone="ember">{error}</Small> : null}

      <PrimaryButton label="See what a guest sees" onPress={() => router.push({ pathname: '/p/[id]', params: { id: potluck.id } })} />

      <SecondaryButton
        label={nudgeLabel}
        selected={nudge !== 'idle'}
        onPress={nudgeGroup}
        accessibilityHint={canShare() ? 'Opens a message with what is still needed and the link' : 'Copies a message with what is still needed and the link'}
      />
      {nudge === 'copied' ? (
        <Small accessibilityLiveRegion="polite">Copied. Paste it into your group chat.</Small>
      ) : null}
      {manual && manual.text !== url ? <ManualCopy label={manual.label} text={manual.text} /> : null}

      {editError ? <Small tone="ember">{editError}</Small> : null}

      {confirmDelete ? (
        <View style={styles.deleteBlock}>
          <Small>The link will stop working and the list of who is bringing what will be gone for everyone.</Small>
          <View style={styles.deleteRow}>
            <SecondaryButton label="Delete it" loading={working === 'potluck'} onPress={() => void deletePotluck()} style={styles.flex} />
            <SecondaryButton label="Keep it" disabled={working === 'potluck'} onPress={() => setConfirmDelete(false)} style={styles.flex} />
          </View>
        </View>
      ) : (
        <TextLink label="Delete this potluck" size={14} align="center" onPress={() => setConfirmDelete(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: 6 },
  flex: { flex: 1 },
  slotSide: { alignItems: 'flex-end' },
  deleteBlock: { gap: 10 },
  deleteRow: { flexDirection: 'row', gap: 12 },
  shareRow: { flexDirection: 'row', gap: 6 },
  linkBox: {
    flex: 1,
    minWidth: 0,
    height: 52,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRadius: radii.input,
    backgroundColor: colors.page,
    ...borders.control,
  },
  linkText: { color: colors.ink, fontFamily: bodyFamily('medium') },
  copy: { minWidth: 92 },
  sectionTitle: { marginTop: 8 },
  slotText: { flex: 1, minWidth: 0, gap: 2 },
  tallyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
