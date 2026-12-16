import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/theme';

export type IconName =
  | 'decide'
  | 'fridge'
  | 'week'
  | 'you'
  | 'back'
  | 'forward'
  | 'minus'
  | 'plus'
  | 'close'
  | 'check'
  | 'pin'
  | 'link'
  | 'external'
  | 'clock'
  | 'people'
  | 'cloche';

/** Path data on a 24 x 24 grid, ink line work with round caps and joins. */
const PATHS: Record<Exclude<IconName, 'you' | 'pin' | 'clock' | 'people'>, string> = {
  decide: 'M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 11h20M9 7c-1-1.5 1-2.5 0-4M15 7c-1-1.5 1-2.5 0-4',
  fridge: 'M6 3h12v18H6zM6 10h12M9.5 6v1.5M9.5 13v3',
  week: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  external: 'M14 5h5v5M19 5l-8 8M11 7H6v11h11v-5',
  cloche: 'M3 18h18M5 18a7 7 0 0 1 14 0M12 8v3M10.5 8h3',
};

export interface IconProps {
  name: IconName;
  /** Width and height in px. Default 22. */
  size?: number;
  /** Stroke colour. Default ink. */
  color?: string;
  /** Default 1.75 (the tab bar uses 2). */
  strokeWidth?: number;
}

/** Decorative by default: hidden from screen readers. Label the control that holds it. */
export function Icon({ name, size = 22, color = colors.ink, strokeWidth = 1.75 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      {name === 'you' ? (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
        </>
      ) : name === 'pin' ? (
        <>
          <Path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
          <Circle cx={12} cy={10} r={2.25} />
        </>
      ) : name === 'clock' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} />
          <Path d="M12 7.5V12l3 2" />
        </>
      ) : name === 'people' ? (
        <>
          <Circle cx={9} cy={8.5} r={3.25} />
          <Path d="M3 20c0-3.2 2.8-5 6-5s6 1.8 6 5M16 5.5a3.25 3.25 0 0 1 0 6M17.5 15.3c2.1.6 3.5 2.2 3.5 4.7" />
        </>
      ) : (
        <Path d={PATHS[name]} />
      )}
    </Svg>
  );
}

export interface LanternMarkProps {
  /** Rendered width in px; height follows the 30:32 drawing. Default 28. */
  size?: number;
}

/** The lantern beside the wordmark. Decide tab only. */
export function LanternMark({ size = 28 }: LanternMarkProps) {
  return (
    <Svg
      width={size}
      height={(size * 30) / 28}
      viewBox="0 0 30 32"
      fill="none"
      stroke={colors.ink}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      <Path d="M11 5a4 4 0 0 1 8 0" />
      <Path d="M9 9h12" />
      <Path d="M10 9 8 24h14L20 9" />
      <Path d="M7 28h16" />
      <Path d="M9 24v4M21 24v4" />
      <Path
        d="M15 21c-2.2 0-3-1.6-3-3 0-2 2-3 3-5.5 1 2.5 3 3.5 3 5.5 0 1.4-.8 3-3 3z"
        fill={colors.gold}
        stroke={colors.emberDeep}
        strokeWidth={1.5}
      />
    </Svg>
  );
}
