/**
 * The supporter price as shown to people, e.g. "$4". The owner sets EXPO_PUBLIC_SUPPORTER_PRICE
 * once the price is decided; until then every screen shows the "[YOUR PRICE]" placeholder.
 * This is the only place the price is named.
 */
export const PRICE_LABEL = (process.env.EXPO_PUBLIC_SUPPORTER_PRICE ?? '').trim() || '[YOUR PRICE]';

/** Where people write in. A placeholder until the owner sets EXPO_PUBLIC_CONTACT_EMAIL. */
export const CONTACT_EMAIL = (process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '').trim() || '[YOUR EMAIL]';
