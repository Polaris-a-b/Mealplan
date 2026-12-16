import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { bodyFamily, borders, colors, layout, radii, type } from '@/theme';

import { Icon } from './icons';
import { pressFx } from './press';

// ---------------------------------------------------------------- Chip

export interface ChipProps {
  label: string;
  /** Toggle state. Ignored when `onRemove` is set. */
  selected?: boolean;
  onPress?: () => void;
  /** Turns the chip into a "remove" chip with a small cross (fridge items). */
  onRemove?: () => void;
  disabled?: boolean;
  /** 'radio' when the chip is one choice of several inside a radiogroup. Default: a toggle button. */
  role?: 'radio';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** A 44px toggle chip. Off: page with a line-strong border. On: stone with light text. */
export function Chip({ label, selected = false, onPress, onRemove, disabled, role, accessibilityLabel, style }: ChipProps) {
  const removable = !!onRemove;
  const radio = role === 'radio' && !removable;
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityLabel={accessibilityLabel ?? (removable ? `Remove ${label}` : label)}
      accessibilityState={removable ? { disabled: !!disabled } : radio ? { checked: selected, disabled: !!disabled } : { selected, disabled: !!disabled }}
      aria-pressed={removable || radio ? undefined : selected}
      disabled={disabled}
      onPress={removable ? onRemove : onPress}
      style={pressFx([styles.chip, selected && !removable ? styles.chipOn : null, removable ? styles.chipRemovable : null, style], disabled)}>
      <Text style={[type.chip, selected && !removable ? styles.chipOnText : null]}>{label}</Text>
      {removable ? <Icon name="close" size={14} color={colors.inkSoft} /> : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------- Segmented

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
  /** Read instead of the label, e.g. "Two dollar signs, moderate". */
  accessibilityLabel?: string;
}

export interface SegmentedProps<T extends string | number> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers, e.g. "Meal". */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}

/** One choice out of two to four, in equal segments on a parchment-deep track. */
export function Segmented<T extends string | number>({ options, value, onChange, accessibilityLabel, style }: SegmentedProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.track, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onChange(o.value)}
            style={pressFx([styles.segment, on ? styles.segmentOn : null])}>
            <Text numberOfLines={1} style={type.control}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Stepper

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Default 1. */
  step?: number;
  /** Text between the buttons. Default is the number. e.g. (n) => `Serves ${n}`. */
  format?: (value: number) => string;
  /** e.g. "Fewer servings" / "More servings". */
  decrementLabel: string;
  incrementLabel: string;
  /** Larger centre text (19px), as on the potluck set-up screen. */
  large?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Minus, value, plus. Each button is a 44px square. */
export function Stepper({ value, onChange, min, max, step = 1, format, decrementLabel, incrementLabel, large, style }: StepperProps) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <View style={[styles.stepper, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={decrementLabel}
        accessibilityState={{ disabled: atMin }}
        disabled={atMin}
        onPress={() => set(value - step)}
        style={pressFx(styles.stepButton, atMin)}>
        <Icon name="minus" size={18} />
      </Pressable>
      <Text
        accessibilityLiveRegion="polite"
        aria-live="polite"
        style={[type.small, styles.stepValue, large ? styles.stepValueLarge : null]}>
        {format ? format(value) : String(value)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={incrementLabel}
        accessibilityState={{ disabled: atMax }}
        disabled={atMax}
        onPress={() => set(value + step)}
        style={pressFx(styles.stepButton, atMax)}>
        <Icon name="plus" size={18} />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- Switch

export interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Required: the switch has no visible text of its own. */
  accessibilityLabel: string;
  disabled?: boolean;
}

/** The only fully-rounded control. On: gold track, ink knob. Off: line-strong track, page knob. */
export function Switch({ value, onValueChange, accessibilityLabel, disabled }: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={pressFx(styles.switchTarget, disabled)}>
      <View style={[styles.switchTrack, value ? styles.switchTrackOn : null]}>
        <View style={[styles.switchKnob, value ? styles.switchKnobOn : null]} />
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- Slider

export interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Default 1. */
  step?: number;
  accessibilityLabel: string;
  /** Spoken value, e.g. (n) => `${n} minutes`. */
  formatValue?: (value: number) => string;
  style?: StyleProp<ViewStyle>;
}

const THUMB = 24;

/** A range slider (the "Time to cook" control). Drag, tap the track, or use arrow keys on web. */
export function Slider({ value, onChange, min, max, step = 1, accessibilityLabel, formatValue, style }: SliderProps) {
  const [width, setWidth] = useState(0);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const snap = (n: number) => clamp(min + Math.round((n - min) / step) * step);
  const ratio = max > min ? (clamp(value) - min) / (max - min) : 0;
  const travel = Math.max(0, width - THUMB);

  const fromTouch = (e: GestureResponderEvent) => {
    if (travel <= 0) return;
    const x = e.nativeEvent.locationX - THUMB / 2;
    const next = snap(min + (Math.min(travel, Math.max(0, x)) / travel) * (max - min));
    if (next !== value) onChange(next);
  };
  const nudge = (dir: 1 | -1) => {
    const next = snap(value + dir * step);
    if (next !== value) onChange(next);
  };
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') nudge(1);
    if (e.nativeEvent.actionName === 'decrement') nudge(-1);
  };

  return (
    <View
      accessible
      focusable
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value, text: formatValue ? formatValue(value) : String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      onKeyDown={(e) => {
        const key = e.nativeEvent.key;
        if (key === 'ArrowRight' || key === 'ArrowUp') nudge(1);
        if (key === 'ArrowLeft' || key === 'ArrowDown') nudge(-1);
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={fromTouch}
      onResponderMove={fromTouch}
      style={[styles.slider, style]}>
      <View pointerEvents="none" style={styles.sliderRail}>
        <View style={[styles.sliderFill, { width: THUMB / 2 + ratio * travel }]} />
      </View>
      <View pointerEvents="none" style={[styles.sliderThumb, { left: ratio * travel }]} />
    </View>
  );
}

// ---------------------------------------------------------------- Field

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  /** Sentence case, e.g. "Won't eat". Always given; hide it visually with `hideLabel`. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Keep the label for screen readers only (the fridge "Add an ingredient" box). */
  hideLabel?: boolean;
  /** Light label, for a field on the ink card. */
  onDark?: boolean;
  /** Input height. Default 52. */
  height?: number;
  /** Bold input text (the time fields on the Autopilot card). */
  strong?: boolean;
  /** Style of the wrapper (use `{ flex: 1 }` to share a row with a button). */
  style?: StyleProp<ViewStyle>;
}

/** Label + text input. */
export function Field({ label, value, onChangeText, hideLabel, onDark, height = 52, strong, style, ...input }: FieldProps) {
  return (
    <View style={[styles.field, style]}>
      {hideLabel ? null : (
        <Text style={[type.label, onDark ? styles.labelOnDark : null]} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>
          {label}
        </Text>
      )}
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={colors.inkSoft}
        selectionColor={colors.ember}
        cursorColor={colors.ember}
        {...input}
        value={value}
        onChangeText={onChangeText}
        style={[type.input, styles.input, { height }, strong ? { fontFamily: bodyFamily('bold') } : null]}
      />
    </View>
  );
}

// ---------------------------------------------------------------- NumberDisc

export interface NumberDiscProps {
  n: number | string;
}

/** The 30px parchment-deep disc that numbers recipe steps and ranks restaurants. */
export function NumberDisc({ n }: NumberDiscProps) {
  return (
    <View style={styles.disc}>
      <Text style={[type.small, styles.discText]}>{n}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: layout.touch,
    paddingHorizontal: 16,
    borderRadius: radii.chip,
    backgroundColor: colors.page,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...borders.control,
  },
  chipOn: { backgroundColor: colors.stone, borderColor: colors.stone },
  chipOnText: { color: colors.onDark },
  chipRemovable: { paddingLeft: 16, paddingRight: 12 },

  track: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    backgroundColor: colors.parchmentDeep,
    borderRadius: radii.track,
    ...borders.control,
  },
  segment: { flex: 1, height: layout.touch, borderRadius: radii.segment, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.page },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepButton: {
    width: layout.touch,
    height: layout.touch,
    borderRadius: radii.button,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    ...borders.control,
  },
  stepValue: { minWidth: 58, textAlign: 'center', color: colors.ink, fontFamily: bodyFamily('extraBold') },
  stepValueLarge: { minWidth: 36, fontSize: 19, lineHeight: 24 },

  switchTarget: { width: 60, height: layout.touch, justifyContent: 'center' },
  switchTrack: { width: 60, height: 32, borderRadius: 16, paddingHorizontal: 4, backgroundColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  switchTrackOn: { backgroundColor: colors.gold, justifyContent: 'flex-end' },
  switchKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.page },
  switchKnobOn: { backgroundColor: colors.ink },

  slider: { height: layout.touch, justifyContent: 'center' },
  sliderRail: { height: 8, borderRadius: 4, backgroundColor: colors.parchmentDeep, overflow: 'hidden', ...borders.control },
  sliderFill: { height: '100%', backgroundColor: colors.ember },
  sliderThumb: {
    position: 'absolute',
    top: (layout.touch - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.ember,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },

  field: { gap: 6 },
  labelOnDark: { color: colors.onDarkSoft },
  input: { paddingHorizontal: 16, paddingVertical: 0, borderRadius: radii.input, backgroundColor: colors.page, ...borders.control },

  disc: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.parchmentDeep,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  discText: { color: colors.ink, fontFamily: bodyFamily('extraBold') },
});
