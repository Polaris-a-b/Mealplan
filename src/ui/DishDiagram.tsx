import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { colors, type } from '@/theme';

export interface DishDiagramProps {
  /** Dish name for the caption. */
  name: string;
  /** Figure number for the caption ("Fig. 1."). */
  figNo: number;
  /** Four labels: top-left, top-right, bottom-left, bottom-right. Keep each under ~16 characters. */
  parts: readonly [string, string, string, string];
  style?: StyleProp<ViewStyle>;
}

/** The drawing's own outline: dark, because it is drawn on white china. */
const INK = colors.onPlate;

/**
 * A steaming bowl with what goes into it named round the edge, and a caption. The same bowl for
 * every dish, so it shows nothing that would be wrong for some of them. Dish screen only. It draws its own block, so do not wrap it in a Card.
 */
export function DishDiagram({ name, figNo, parts, style }: DishDiagramProps) {
  const caption = `Fig. ${figNo}. ${name}, as I make it`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Drawing of ${name} with ${parts.join(', ')} labelled`} style={[styles.figure, style]}>
      <View style={styles.stage}>
        <Svg aria-hidden width="100%" height="100%" viewBox="0 26 315 130" fill="none" stroke={INK} strokeWidth={1.75} strokeLinejoin="round">
          <Ellipse cx={157} cy={143} rx={54} ry={7} fill={colors.trough} stroke="none" />
          <Path d="M137 125v6c12 5 28 5 40 0v-6" fill={colors.plateShade} />
          <Path d="M95 78c2 34 27 50 62 50s60-16 62-50z" fill={colors.plate} />
          <Path d="M219 78c-2 34-27 50-62 50 24-6 40-22 44-50z" fill={colors.plateShade} stroke="none" />
          <Path d="M95 78c2 34 27 50 62 50s60-16 62-50" />
          <Ellipse cx={157} cy={78} rx={62} ry={20} fill={colors.plate} />
          <Ellipse cx={157} cy={79} rx={54} ry={15} fill={colors.broth} />
          <Path d="M137 50c-6-6 6-11 0-18M157 46c-6-6 6-11 0-18M177 50c-6-6 6-11 0-18" stroke={colors.lineStrong} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
        <Text numberOfLines={1} style={[type.caption, styles.label, styles.topLeft]}>{parts[0]}</Text>
        <Text numberOfLines={1} style={[type.caption, styles.label, styles.topRight]}>{parts[1]}</Text>
        <Text numberOfLines={1} style={[type.caption, styles.label, styles.bottomLeft]}>{parts[2]}</Text>
        <Text numberOfLines={1} style={[type.caption, styles.label, styles.bottomRight]}>{parts[3]}</Text>
      </View>
      <Text style={[type.caption, styles.caption]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.slab },
  stage: { width: '100%', aspectRatio: 315 / 130 },
  label: { position: 'absolute', maxWidth: '41%' },
  topLeft: { left: 0, top: 4 },
  topRight: { right: 0, top: 4, textAlign: 'right' },
  bottomLeft: { left: 0, bottom: 4, maxWidth: '35%' },
  bottomRight: { right: 0, bottom: 4, maxWidth: '35%', textAlign: 'right' },
  caption: { marginTop: 6, color: colors.inkSoft },
});
