import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { bodyFamily, borders, colors, layout, spacing, type } from '@/theme';

import { Icon } from './icons';
import { pressFx } from './press';
import { PlateShade } from './Scene';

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

/** A 44px toggle. Off: a grey block. On: a white one. */
export function Chip({ label, selected = false, onPress, onRemove, disabled, role, accessibilityLabel, style }: ChipProps) {
  const removable = !!onRemove;
  const radio = role === 'radio' && !removable;
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityLabel={accessibilityLabel ?? (removable ? `Remove ${label}` : label)}
      accessibilityState={removable ? { disabled: !!disabled } : radio ? { checked: selected, disabled: !!disabled } : { selected, disabled: !!disabled }}
      aria-pressed={removable || radio ? undefined : selected}
      aria-checked={radio ? selected : undefined}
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

/** One choice out of two to four, in equal blocks. The chosen one is white. */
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
            aria-checked={on}
            onPress={() => onChange(o.value)}
            style={pressFx([styles.segment, on ? styles.segmentOn : null])}>
            <Text numberOfLines={1} style={[type.control, on ? styles.onPlateText : null]}>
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
        style={[type.rowTitle, styles.stepValue, large ? styles.stepValueLarge : null]}>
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

/** On: orange track. Off: grey track. */
export function Switch({ value, onValueChange, accessibilityLabel, disabled }: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      aria-checked={value}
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

const THUMB = 16;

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
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={formatValue ? formatValue(value) : String(value)}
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
  /** Dark label, for a field on a white plate. */
  onPlate?: boolean;
  /** Input height. Default 52. */
  height?: number;
  /** Bold input text (the time fields on the Autopilot card). */
  strong?: boolean;
  /** Style of the wrapper (use `{ flex: 1 }` to share a row with a button). */
  style?: StyleProp<ViewStyle>;
}

/** Label + text input. */
export function Field({ label, value, onChangeText, hideLabel, onPlate, height = 52, strong, style, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, style]}>
      {hideLabel ? null : (
        <Text style={[type.label, onPlate ? styles.labelOnPlate : null]} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>
          {label}
        </Text>
      )}
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={colors.inkSoft}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        {...input}
        value={value}
        onChangeText={onChangeText}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[type.input, styles.input, { height }, strong ? { fontFamily: bodyFamily('bold') } : null, focused ? styles.inputFocused : null]}
      />
    </View>
  );
}

// ---------------------------------------------------------------- NumberDisc

export interface NumberDiscProps {
  n: number | string;
}

/** The large numeral beside a recipe step or a ranked restaurant. */
export function NumberDisc({ n }: NumberDiscProps) {
  return (
    <View style={styles.disc}>
      <Text style={type.figure}>{n}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- MealTiles

export interface TileOption<T extends string> {
  value: T;
  label: string;
  /** Path data on a 24 x 24 grid, drawn large and cropped by the tile's corner. */
  art: string;
}

export interface TilesProps<T extends string> {
  options: readonly TileOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

/** The first choice on the Decide tab, set as large as it matters: one word to a tile. */
export function Tiles<T extends string>({ options, value, onChange, accessibilityLabel }: TilesProps<T>) {
  const small = useWindowDimensions().width < 350;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.tiles}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on, checked: on }}
            aria-checked={on}
            onPress={() => onChange(o.value)}
            style={pressFx([styles.tile, on ? styles.tileOn : null])}>
            {on ? <PlateShade /> : null}
            <View style={styles.tileArt} aria-hidden>
              <Svg width={92} height={92} viewBox="0 0 24 24">
                <Path d={o.art} fill={on ? colors.onPlate : colors.ink} opacity={on ? 0.12 : 0.1} />
              </Svg>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[type.tile, small ? styles.tileSmall : null, on ? styles.onPlateText : styles.tileOff]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- StockTile

export interface StockTileProps {
  label: string;
  onRemove: () => void;
}

/** One thing in the fridge, on its own block. Two to a row, so most names fit in full. */
export function StockTile({ label, onRemove }: StockTileProps) {
  return (
    <View style={styles.stock}>
      <Text numberOfLines={2} style={[type.rowTitle, styles.stockName]}>
        {label}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} onPress={onRemove} style={pressFx(styles.stockRemove)}>
        <Icon name="close" size={16} color={colors.inkSoft} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  onPlateText: { color: colors.onPlate },
  chip: { minHeight: layout.touch, paddingHorizontal: 16, backgroundColor: colors.key, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  chipOn: { backgroundColor: colors.chosen },
  chipOnText: { color: colors.onPlate },
  chipRemovable: { paddingLeft: 16, paddingRight: 12 },

  track: { flexDirection: 'row', gap: spacing.seam },
  segment: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.key },
  segmentOn: { backgroundColor: colors.chosen },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepButton: { width: layout.touch, height: layout.touch, backgroundColor: colors.key, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 70, textAlign: 'center' },
  stepValueLarge: { ...type.figure, minWidth: 44 },

  switchTarget: { width: 60, height: layout.touch, justifyContent: 'center' },
  switchTrack: { width: 60, height: 30, padding: 4, backgroundColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  switchTrackOn: { backgroundColor: colors.accent, justifyContent: 'flex-end' },
  switchKnob: { width: 24, height: 22, backgroundColor: colors.plate },
  switchKnobOn: { backgroundColor: colors.onAccent },

  slider: { height: layout.touch, justifyContent: 'center' },
  sliderRail: { height: 6, backgroundColor: colors.lineStrong, overflow: 'hidden' },
  sliderFill: { height: '100%', backgroundColor: colors.accent },
  sliderThumb: { position: 'absolute', top: (layout.touch - 30) / 2, width: THUMB, height: 30, backgroundColor: colors.plate },

  field: { gap: 6 },
  labelOnPlate: { color: colors.onPlateSoft },
  input: { paddingHorizontal: 14, paddingVertical: 0, borderRadius: 0, backgroundColor: colors.trough, ...borders.control },
  inputFocused: { borderBottomColor: colors.accent },

  disc: { width: 30, flexShrink: 0 },

  tiles: { flexDirection: 'row', gap: spacing.seam },
  tile: { flex: 1, minHeight: 108, backgroundColor: colors.slab, justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 8, overflow: 'hidden', borderBottomWidth: 5, borderBottomColor: colors.key },
  tileOn: { backgroundColor: colors.plate, borderBottomColor: colors.accent },
  tileOff: { color: colors.inkSoft },
  tileSmall: { fontSize: 32, lineHeight: 34 },
  tileArt: { position: 'absolute', right: -16, top: -18 },

  stock: { flexGrow: 1, flexBasis: '48%', maxWidth: '50%', minHeight: 52, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.slab },
  stockName: { flex: 1, minWidth: 0, paddingVertical: 8 },
  stockRemove: { width: 48, minHeight: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
