/**
 * THE ONE PLACE FONTS ARE CHOSEN.
 *
 * To swap a typeface: install its @expo-google-fonts package (or add .ttf files), change the
 * imports below, and point the role entries at the new family names. Nothing else in the app
 * names a font family.
 *
 * Roles
 *   display   headings, the wordmark, large names on a coloured card
 *   body      everything else: body, buttons, chips, labels, numbers, tabs
 *   note      the cook's own voice (italic margin note)
 *   smallCaps diagram labels, figure captions, stamped tags
 *
 * Each weight of a custom font is its own family on React Native, so styles must use the
 * `fontFamily` from here and must NOT also set `fontWeight` or `fontStyle` (that would make
 * the platform fake a bold or an italic on top of the real one).
 */
import { Alegreya_500Medium_Italic } from '@expo-google-fonts/alegreya/500Medium_Italic';
import { Alegreya_700Bold } from '@expo-google-fonts/alegreya/700Bold';
import { Alegreya_800ExtraBold } from '@expo-google-fonts/alegreya/800ExtraBold';
import { AlegreyaSans_400Regular } from '@expo-google-fonts/alegreya-sans/400Regular';
import { AlegreyaSans_500Medium } from '@expo-google-fonts/alegreya-sans/500Medium';
import { AlegreyaSans_700Bold } from '@expo-google-fonts/alegreya-sans/700Bold';
import { AlegreyaSans_800ExtraBold } from '@expo-google-fonts/alegreya-sans/800ExtraBold';
import { AlegreyaSC_700Bold } from '@expo-google-fonts/alegreya-sc/700Bold';

/** Font files to load at start-up. Keys are the family names used in `fonts` below. */
export const fontAssets = {
  Alegreya_500Medium_Italic,
  Alegreya_700Bold,
  Alegreya_800ExtraBold,
  AlegreyaSans_400Regular,
  AlegreyaSans_500Medium,
  AlegreyaSans_700Bold,
  AlegreyaSans_800ExtraBold,
  AlegreyaSC_700Bold,
};

type Family = keyof typeof fontAssets;

/** Role -> weight -> loaded family name. */
export const fonts = {
  display: {
    bold: 'Alegreya_700Bold',
    extraBold: 'Alegreya_800ExtraBold',
  },
  body: {
    regular: 'AlegreyaSans_400Regular',
    medium: 'AlegreyaSans_500Medium',
    bold: 'AlegreyaSans_700Bold',
    extraBold: 'AlegreyaSans_800ExtraBold',
  },
  note: {
    italic: 'Alegreya_500Medium_Italic',
  },
  smallCaps: {
    bold: 'AlegreyaSC_700Bold',
  },
} as const satisfies Record<string, Record<string, Family>>;

export type BodyWeight = keyof typeof fonts.body;

/**
 * Per-role metrics that depend on the typeface. Small caps are tracked a little (0.04em in the
 * spec); a replacement face may want a different value, or zero.
 */
export const fontTuning = {
  smallCapsTracking: 0.04,
} as const;
