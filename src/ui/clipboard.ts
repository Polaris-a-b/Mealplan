/**
 * Copy text from a press. Call it first thing in the press handler, before any await: browsers
 * only allow a clipboard write during the click itself, and a sandboxed frame may refuse it
 * outright. Resolves false instead of throwing, so the screen can show the text to copy by hand.
 * Nothing here ever reads the clipboard.
 */
import * as Clipboard from 'expo-clipboard';
import { Platform } from 'react-native';

export function copyText(text: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    try {
      const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
      if (!clip || typeof clip.writeText !== 'function') return Promise.resolve(false);
      return clip.writeText(text).then(
        () => true,
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  }
  return Clipboard.setStringAsync(text).then(
    (done) => done !== false,
    () => false,
  );
}
