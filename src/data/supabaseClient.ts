/**
 * Identity for the real backend. Every install signs in anonymously the first time it needs
 * the backend, with no screen and no email. The session is kept in AsyncStorage by the client
 * in supabase.ts, so the same anonymous user (and their pick count and plan) comes back on the
 * next launch.
 *
 * Only the project URL and the public anon key are involved. Nothing here is a secret.
 */
import { getDeviceId } from './device';
import { getSupabase, hasSupabase } from './supabase';

export { getDeviceId, getSupabase, hasSupabase };

let signingIn: Promise<boolean> | null = null;

async function signIn(): Promise<boolean> {
  const auth = getSupabase().auth;
  try {
    const { data } = await auth.getSession();
    if (data.session) return true;
    const { error } = await auth.signInAnonymously();
    return !error;
  } catch {
    return false;
  }
}

/**
 * Make sure there is a signed-in (anonymous) user. Resolves false when sign-in could not be
 * completed (offline, or anonymous sign-ins are switched off in the project). Concurrent calls
 * share one attempt, so a cold start never creates two users.
 */
export function ensureSession(): Promise<boolean> {
  signingIn ??= signIn().finally(() => {
    signingIn = null;
  });
  return signingIn;
}

/**
 * Drop a session the server no longer accepts (the user was deleted, or the refresh token
 * expired) and start a fresh anonymous one. The old user's pick count and plan do not carry over.
 */
export async function renewSession(): Promise<boolean> {
  try {
    await getSupabase().auth.signOut({ scope: 'local' });
  } catch {
    // Nothing to clear.
  }
  return ensureSession();
}
