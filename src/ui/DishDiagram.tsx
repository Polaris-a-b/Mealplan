import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { borders, colors, radii, shadows, type } from '@/theme';

export interface DishDiagramProps {
  /** Dish name for the caption. */
  name: string;
  /** Figure number for the caption ("Fig. 1."). */
  figNo: number;
  /** Four labels: top-left, top-right, bottom-left, bottom-right. Keep each under ~16 characters. */
  parts: readonly [string, string, string, string];
  style?: StyleProp<ViewStyle>;
}

const INK = colors.ink;

/**
 * Signature 6: the labelled ink diagram. A bowl drawn in ink with four leader lines running to
 * small-caps labels, and a figure caption. Dish screen only. It draws its own page card, so do
 * not wrap it in a Card.
 */
export function DishDiagram({ name, figNo, parts, style }: DishDiagramProps) {
  const caption = `Fig. ${figNo}. ${name}, as I make it`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Drawing of ${name} with ${parts.join(', ')} labelled`} style={[styles.figure, style]}>
      <View style={styles.stage}>
        <Svg width="100%" height="100%" viewBox="0 0 315 170" fill="none" stroke={INK} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M120 141h76M132 146h52M202 141h12M104 141h8" />
          <Path d="M137 125v6c12 5 28 5 40 0v-6" fill={colors.page} />
          <Path d="M95 78c2 34 27 50 62 50s60-16 62-50z" fill={colors.page} />
          <Path d="M199 101l9-12M192 110l13-17M183 117l13-17M173 122l10-13M110 104c4 7 9 12 15 15" />
          <Ellipse cx={157} cy={78} rx={62} ry={20} fill={colors.page} />
          <Ellipse cx={157} cy={79} rx={54} ry={15} fill={colors.emberWash} />
          <Path d="M118 76c7-7 14 5 21-2s13 5 20-1M122 82c8-6 14 5 22-1s13 4 20 0M130 70c6-5 12 4 18-1s10 3 15 0M128 88c7-4 13 4 20 0s11 2 16 0" />
          <Path d="M168 73a12 7 0 0 1 24 0z" fill={colors.gold} />
          <Path d="M176 71.5a4 2.5 0 0 1 8 0" strokeWidth={1.25} />
          <Path d="M186 84c2-7 9-9 17-7-1 7-8 10-17 7zM176 88c0-5 5-8 11-7-1 5-5 8-11 7z" fill={colors.page} />
          <Path d="M188 83l10-4" strokeWidth={1.25} />
          <Circle cx={112} cy={83} r={2.5} fill={colors.page} strokeWidth={1.25} />
          <Circle cx={119} cy={87} r={2.5} fill={colors.page} strokeWidth={1.25} />
          <Circle cx={111} cy={77} r={2} fill={colors.page} strokeWidth={1.25} />
          <G strokeWidth={1}>
            <Path d="M136 73L46 26M180 70L270 26M112 83L52 144M198 81L262 144" />
          </G>
          <G fill={INK} stroke="none">
            <Circle cx={136} cy={73} r={2.2} />
            <Circle cx={180} cy={70} r={2.2} />
            <Circle cx={112} cy={83} r={1.6} />
            <Circle cx={198} cy={81} r={2.2} />
          </G>
        </Svg>
        <Text numberOfLines={1} style={[type.smallCaps, styles.label, styles.topLeft]}>{parts[0]}</Text>
        <Text numberOfLines={1} style={[type.smallCaps, styles.label, styles.topRight]}>{parts[1]}</Text>
        <Text numberOfLines={1} style={[type.smallCaps, styles.label, styles.bottomLeft]}>{parts[2]}</Text>
        <Text numberOfLines={1} style={[type.smallCaps, styles.label, styles.bottomRight]}>{parts[3]}</Text>
      </View>
      <Text style={[type.smallCaps, styles.caption]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.page,
    borderRadius: radii.card,
    ...borders.card,
    ...shadows.card,
  },
  // The drawing keeps its 315:170 shape so the leader lines always end at the corner labels.
  stage: { width: '100%', aspectRatio: 315 / 170 },
  label: { position: 'absolute', maxWidth: '41%' },
  topLeft: { left: 0, top: 4 },
  topRight: { right: 0, top: 4, textAlign: 'right' },
  bottomLeft: { left: 0, bottom: 4, maxWidth: '35%' },
  bottomRight: { right: 0, bottom: 4, maxWidth: '35%', textAlign: 'right' },
  caption: { marginTop: 6, textAlign: 'center', color: colors.inkSoft },
});
