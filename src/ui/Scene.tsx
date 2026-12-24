import { StyleSheet, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import { colors } from '@/theme';

/** Contour lines: one uneven outline, let out step by step. Worked out once, when the file loads. */
const RINGS = Array.from({ length: 6 }, (_, w) =>
  Array.from({ length: 28 }, (__, i) => {
    const t = (i / 28) * Math.PI * 2;
    const r = 92 * (1 + w * 0.22) * (1 + 0.16 * Math.sin(t * 2 + 0.6) + 0.09 * Math.sin(t * 3 + w * 0.22));
    return `${(318 + r * 1.25 * Math.cos(t)).toFixed(0)},${(610 + r * Math.sin(t)).toFixed(0)}`;
  }).join(' '),
);

/** Behind every screen: flat facets, a band of light and contour lines, very quiet. */
export function Scene() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 430 860" preserveAspectRatio="xMidYMid slice">
        <Path d="M250 0h110L120 860H10z" fill={colors.ink} opacity={0.022} />
        <Path d="M430 250 300 520l130 210zM0 860l130-240 150 240z" fill={colors.ink} opacity={0.03} />
        <Path d="M300 520 170 860h260V730z" fill={colors.ink} opacity={0.045} />
        {RINGS.map((points, i) => (
          <Polygon key={i} points={points} fill="none" stroke={colors.ink} strokeWidth={0.75} opacity={0.07} />
        ))}
      </Svg>
    </View>
  );
}

/** The shade that falls across a white plate. Fills its parent; put it first inside the plate. */
export function PlateShade() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Path d="M66 0h34v100H44z" fill={colors.plateShade} />
        <Path d="M88 0h12v100H66z" fill={colors.plate} opacity={0.6} />
      </Svg>
    </View>
  );
}
