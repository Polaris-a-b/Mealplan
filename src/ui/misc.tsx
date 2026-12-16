import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { bodyFamily, borders, colors, radii, type } from '@/theme';

import { LanternMark } from './icons';

export interface WordmarkProps {
  /** 22 on the Decide tab (with the lantern), 18 on the guest potluck page (no lantern), 40 on Welcome. */
  size?: 22 | 18 | 40;
  /** Show the lantern mark. Decide tab only. Default false. */
  mark?: boolean;
}

/** "Mom's Kitchen" set in the display face. */
export function Wordmark({ size = 22, mark = false }: WordmarkProps) {
  return (
    <View style={[styles.wordmark, size >= 40 ? styles.wordmarkLarge : null]}>
      {mark ? <LanternMark size={size >= 40 ? 56 : 28} /> : null}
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
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Inline loading line: a small spinner and a sentence. Announced politely. */
export function Busy({ label, onDark, style }: BusyProps) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite" style={[styles.busy, style]}>
      <ActivityIndicator color={onDark ? colors.onDark : colors.ink} />
      <Text style={[type.small, onDark ? { color: colors.onDarkSoft } : null]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmarkLarge: { gap: 12 },
  wordmarkText: { flexShrink: 1 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  manual: { gap: 6 },
  manualBox: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radii.input, backgroundColor: colors.page, ...borders.control },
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
