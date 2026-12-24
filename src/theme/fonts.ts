/**
 * THE ONE PLACE FONTS ARE CHOSEN.
 *
 * To swap a typeface: add its files to assets/fonts (or install an @expo-google-fonts package),
 * change the entries below, and point the roles at the new family names. Nothing else in the app
 * names a font family.
 *
 * Roles
 *   display   titles, the wordmark, dish names, big numbers: Archivo at its narrowest and heaviest
 *   heading   section headings: a little wider
 *   body      everything else
 *
 * All six are fixed cuts of the Archivo variable font (SIL Open Font License, assets/fonts/OFL.txt),
 * because React Native cannot set the width axis of a variable font. The space in the two narrow
 * cuts is widened, because it cannot set word spacing either.
 *
 * Each weight is its own family on React Native, so styles must use the `fontFamily` from here
 * and must NOT also set `fontWeight` (the platform would fake a bold on top of the real one).
 */
export const fontAssets = {
  ArchivoXC_Black: require('../../assets/fonts/ArchivoXC-Black.ttf'),
  ArchivoXC_ExtraBold: require('../../assets/fonts/ArchivoXC-ExtraBold.ttf'),
  Archivo_Regular: require('../../assets/fonts/Archivo-Regular.ttf'),
  Archivo_Medium: require('../../assets/fonts/Archivo-Medium.ttf'),
  Archivo_Bold: require('../../assets/fonts/Archivo-Bold.ttf'),
  Archivo_ExtraBold: require('../../assets/fonts/Archivo-ExtraBold.ttf'),
} as const;

type Family = keyof typeof fontAssets;

/** Role -> weight -> loaded family name. */
export const fonts = {
  display: { black: 'ArchivoXC_Black' },
  heading: { extraBold: 'ArchivoXC_ExtraBold' },
  body: {
    regular: 'Archivo_Regular',
    medium: 'Archivo_Medium',
    bold: 'Archivo_Bold',
    extraBold: 'Archivo_ExtraBold',
  },
} as const satisfies Record<string, Record<string, Family>>;

export type BodyWeight = keyof typeof fonts.body;
