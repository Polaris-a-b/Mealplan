/**
 * One look at where the device is, for eating out. Never throws and never hangs: a refused
 * permission, a missing location service (a sandboxed web frame refuses it) or a slow fix all
 * come back as a plain answer the screen can put in the cook's words.
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type LocateResult = { ok: true; lat: number; lng: number } | { ok: false; reason: 'denied' | 'unavailable' };

const TIMEOUT_MS = 12_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('location failed'));
      },
    );
  });
}

export async function locateOnce(): Promise<LocateResult> {
  if (Platform.OS === 'web' && (typeof navigator === 'undefined' || !navigator.geolocation)) {
    return { ok: false, reason: 'unavailable' };
  }
  try {
    const permission = await withTimeout(Location.requestForegroundPermissionsAsync(), TIMEOUT_MS);
    if (!permission.granted) return { ok: false, reason: 'denied' };
    const position = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), TIMEOUT_MS);
    return { ok: true, lat: position.coords.latitude, lng: position.coords.longitude };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** What the cook says when she cannot see where you are. */
export function locateMessage(reason: 'denied' | 'unavailable'): string {
  return reason === 'denied'
    ? "I can't see where you are without your say-so, and that's fine. Type your area instead and I'll look there."
    : "I can't see where you are from here, and that's fine. Type your area instead and I'll look there.";
}
