import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { bodyFamily, borders, colors, type } from '@/theme';

import { LanternMark } from './icons';
import { Small } from './text';

export interface WordmarkProps {
  /** 26 on the Decide tab (with the lantern), 22 on the guest potluck page (no lantern), 48 on Welcome. */
  size?: 26 | 22 | 48;
  /** Show the lantern mark. Decide tab only. Default false. */
  mark?: boolean;
}

/** "Mom's Kitchen" set in the display face. */
export function Wordmark({ size = 26, mark = false }: WordmarkProps) {
  return (
    <View style={[styles.wordmark, size >= 40 ? styles.wordmarkLarge : null]}>
      {mark ? <LanternMark size={size >= 40 ? 60 : 30} /> : null}
      {/* The large Welcome wordmark wraps on very narrow screens instead of being cut off. */}
      <Text numberOfLines={size >= 40 ? undefined : 1} style={[type.wordmark, styles.wordmarkText, { fontSize: size, lineHeight: Math.round(size * 1.1) }]}>
        Mom&apos;s Kitchen
      </Text>
    </View>
  );
}

export interface BusyProps {
  /** What she is doing, in her words: "Thinking it over", "Writing it down". */
  label: string;
  onPlate?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Inline loading line: a small spinner and a sentence. Announced politely. */
export function Busy({ label, onPlate, style }: BusyProps) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite" style={[styles.busy, style]}>
      <ActivityIndicator color={onPlate ? colors.onPlate : colors.accent} />
      <Text style={[type.small, onPlate ? { color: colors.onPlateSoft } : null]}>{label}</Text>
    </View>
  );
}

/** Beside what someone won't eat, and under a recipe made around it. */
export function AllergyNote({ style }: { style?: StyleProp<TextStyle> }) {
  return <Small style={style}>Allergic to something? I can get one wrong, so read every ingredient yourself before you cook.</Small>;
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmarkLarge: { gap: 12 },
  wordmarkText: { flexShrink: 1 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  manual: { gap: 6 },
  manualBox: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: colors.trough, ...borders.control },
  manualText: { color: colors.ink, fontFamily: bodyFamily('medium'), userSelect: 'text' },
});

export interface ManualCopyProps {
  /** What to do with it, e.g. "I couldn't copy it here. Select the link and copy it yourself:". */
  label: string;
  /** The whole text, shown in full and selectable. */
  text: string;
}

/** Shown when the clipboard is refused: the text in full, selectable, so it can be copied by hand. */
export function ManualCopy({ label, text }: ManualCopyProps) {
  return (
    <View style={styles.manual} accessibilityLiveRegion="polite">
      <Text style={type.small}>{label}</Text>
      <View style={styles.manualBox}>
        <Text selectable style={[type.small, styles.manualText]}>
          {text}
        </Text>
      </View>
    </View>
  );
}
