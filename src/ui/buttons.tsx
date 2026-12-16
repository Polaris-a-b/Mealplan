import { router, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { bodyFamily, borders, colors, layout, radii, shadows, type } from '@/theme';

import { externalLinkProps } from './href';
import { Icon, type IconName } from './icons';
import { pressFx } from './press';

interface ButtonBase {
  label: string;
  onPress?: () => void;
  /**
   * A URL outside the app. On the web the button is drawn as a real <a> that opens a new tab
   * (the only outbound link a sandboxed frame allows); on a phone the OS opens it.
   */
  href?: string;
  /** Second, smaller line under the label (the Dish screen's "About $5.50 a serving"). */
  sub?: string;
  disabled?: boolean;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  /** Read instead of the label by screen readers. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface PrimaryButtonProps extends ButtonBase {
  /** Icon before the label. */
  icon?: IconName;
}

/** The ember button. ONE per screen. 60px tall (84 with a `sub` line). */
export function PrimaryButton({ label, onPress, href, sub, icon, disabled, loading, accessibilityLabel, accessibilityHint, style, testID }: PrimaryButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? (sub ? `${label}. ${sub}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      {...externalLinkProps(href, onPress)}
      testID={testID}
      style={pressFx([styles.base, styles.primary, sub ? styles.tall : null, style], disabled)}>
      {sub ? (
        <View style={styles.twoLine}>
          <Text style={type.buttonPrimary}>{label}</Text>
          <Text style={[type.small, styles.subPrimary]}>{sub}</Text>
        </View>
      ) : (
        <View style={styles.oneLine}>
          {loading ? <ActivityIndicator color={colors.white} /> : icon ? <Icon name={icon} color={colors.white} /> : null}
          <Text style={type.buttonPrimary}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export interface SecondaryButtonProps extends ButtonBase {
  /** For a toggle such as "Nudge the group": reported as selected. */
  selected?: boolean;
  /** Hug the label (22px side padding) instead of filling the row, e.g. "Add". */
  compact?: boolean;
  /** Use the large two-line shape of the Dish screen choice (84px, 19px label). */
  large?: boolean;
  /** Icon before the label. */
  icon?: IconName;
}

/** Page-coloured button with the ink border. 52px tall. Use for every non-primary action. */
export function SecondaryButton({ label, onPress, href, sub, icon, selected, compact, large, disabled, loading, accessibilityLabel, accessibilityHint, style, testID }: SecondaryButtonProps) {
  const off = disabled || loading;
  const tall = large || !!sub;
  return (
    <Pressable
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? (sub ? `${label}. ${sub}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading, ...(selected === undefined ? null : { selected }) }}
      disabled={off}
      {...externalLinkProps(href, onPress)}
      testID={testID}
      style={pressFx([styles.base, styles.secondary, tall ? styles.tall : null, compact ? styles.compact : null, style], disabled)}>
      {tall ? (
        <View style={styles.twoLine}>
          <Text style={[type.buttonPrimary, styles.inkText]}>{label}</Text>
          {sub ? <Text style={[type.small, styles.subSecondary]}>{sub}</Text> : null}
        </View>
      ) : (
        <View style={styles.oneLine}>
          {loading ? <ActivityIndicator color={colors.ink} /> : icon ? <Icon name={icon} size={20} /> : null}
          <Text style={type.buttonSecondary}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export interface TextLinkProps {
  label: string;
  onPress?: () => void;
  /** A URL outside the app: a real <a target="_blank"> on the web. */
  href?: string;
  /** Font size. Default 15. */
  size?: 14 | 15 | 16;
  /** Default true. */
  underline?: boolean;
  /** Where the words sit in the 44px-tall target. Default 'flex-start'. */
  align?: 'flex-start' | 'center' | 'flex-end';
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

/** A text action in stone-deep, 44px tall. */
export function TextLink({ label, onPress, href, size = 15, underline = true, align = 'flex-start', disabled, accessibilityLabel, accessibilityHint, style }: TextLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...externalLinkProps(href, onPress)}
      hitSlop={4}
      style={pressFx([styles.link, { alignSelf: align }, style], disabled)}>
      <Text style={[type.control, styles.linkText, { fontSize: size }, underline && styles.underline]}>{label}</Text>
    </Pressable>
  );
}

export interface BackLinkProps {
  /** Usually the name of the screen it returns to. Default "Back". */
  label?: string;
  /** Override the default (go back, or replace with `fallback` when there is no history). */
  onPress?: () => void;
  /** Where to go when the screen was opened directly (deep link, web reload). Default "/". */
  fallback?: Href;
}

/** Chevron + label at the top of a detail screen. */
export function BackLink({ label = 'Back', onPress, fallback = '/' }: BackLinkProps) {
  const go = onPress ?? (() => (router.canGoBack() ? router.back() : router.replace(fallback)));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${label === 'Back' ? 'the previous screen' : label}`} onPress={go} hitSlop={4} style={pressFx(styles.back)}>
      <Icon name="back" size={18} />
      <Text style={type.control}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    ...borders.card,
  },
  primary: { height: 60, backgroundColor: colors.ember, ...shadows.primaryButton },
  secondary: { height: 52, backgroundColor: colors.page },
  tall: { height: 84, alignItems: 'stretch' },
  compact: { paddingHorizontal: 22 },
  oneLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  twoLine: { gap: 2 },
  inkText: { color: colors.ink },
  subPrimary: { color: colors.white, fontFamily: bodyFamily('bold') },
  subSecondary: { color: colors.inkSoft, fontFamily: bodyFamily('bold') },
  link: { minHeight: layout.touch, minWidth: layout.touch, justifyContent: 'center' },
  linkText: { color: colors.stoneDeep },
  underline: { textDecorationLine: 'underline' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, height: layout.touch, alignSelf: 'flex-start' },
});
