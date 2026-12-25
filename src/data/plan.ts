/**
 * The supporter price as shown to people, e.g. "$4". The owner sets EXPO_PUBLIC_SUPPORTER_PRICE
 * once the price is decided; until then it is null and the screens leave the price out.
 * This is the only place the price is named.
 */
export const PRICE_LABEL: string | null = (process.env.EXPO_PUBLIC_SUPPORTER_PRICE ?? '').trim() || null;

/** Where people write in. Null, and left out of About, until the owner sets EXPO_PUBLIC_CONTACT_EMAIL. */
export const CONTACT_EMAIL: string | null = (process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '').trim() || null;
