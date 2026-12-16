/**
 * Links that leave the app (maps, a recipe's source). On the web they are real anchors that
 * open in a new tab: <a href target="_blank" rel="noopener">. That is the only kind of outbound
 * link a sandboxed frame lets through; window.open and Linking.openURL are refused there.
 * On iOS and Android there is no anchor, so the press hands the URL to the OS.
 */
import { Linking, Platform } from 'react-native';

export interface ExternalLinkProps {
  href?: string;
  hrefAttrs?: { target: '_blank'; rel: 'noopener' };
  onPress?: () => void;
}

/**
 * Props to spread on a Pressable. Without an href it is just `onPress`. React Native Web turns a
 * Pressable with `href` into an <a> and lets the browser follow it; `onPress` still runs first.
 */
export function externalLinkProps(href: string | undefined, onPress?: () => void): ExternalLinkProps {
  if (!href) return { onPress };
  if (Platform.OS === 'web') return { href, hrefAttrs: { target: '_blank', rel: 'noopener' }, onPress };
  return {
    onPress: () => {
      onPress?.();
      Linking.openURL(href).catch(() => undefined);
    },
  };
}
