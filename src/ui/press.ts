import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';

/** Shared press feedback: the control dips 1px and dims slightly; disabled controls fade. */
export const pressFx =
  (base: StyleProp<ViewStyle>, disabled?: boolean | null) =>
  ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => [
    base,
    pressed && !disabled ? { opacity: 0.92, transform: [{ translateY: 1 }] } : null,
    disabled ? { opacity: 0.55 } : null,
  ];
