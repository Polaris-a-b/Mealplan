/**
 * The Supabase client. Only the project URL and the public anon key are read here; both are
 * safe to ship. AI and maps keys live in the edge functions and never reach the app.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { storage } from './storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** True when both EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set. */
export const hasSupabase = url.length > 0 && anonKey.length > 0;

let client: SupabaseClient | null = null;

/** Lazily created so the mock build never opens a connection. Throws when not configured. */
export function getSupabase(): SupabaseClient {
  if (!hasSupabase) throw new Error('Supabase is not configured');
  client ??= createClient(url, anonKey, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

const DEVICE_KEY = 'mk.device.v1';
let deviceId: string | null = null;

/** A random id kept on this device, so the backend can count picks without an account. */
export async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId;
  try {
    deviceId = await storage.getItem(DEVICE_KEY);
  } catch {
    deviceId = null;
  }
  if (!deviceId) {
    deviceId = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');
    try {
      await storage.setItem(DEVICE_KEY, deviceId);
    } catch {
      // Not persisted: a new id next launch. The server still enforces its own limits.
    }
  }
  return deviceId;
}
