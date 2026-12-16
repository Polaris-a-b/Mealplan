/**
 * Potluck rules: how many of each dish a table needs, and how mom reads the table.
 * A copy of src/data/potluck.ts (the set-up screen's live preview and the mock use that one);
 * keep the two in step so the preview matches what the server creates.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { capitalize, joinNice, numberWord } from './text.ts';
// @ts-ignore: see above.
import type { Claim, Potluck, PotluckDiet, Slot, SlotKind } from './types.ts';

export const POTLUCK_MIN_PEOPLE = 4;
export const POTLUCK_MAX_PEOPLE = 20;

export const SLOT_LABEL: Record<SlotKind, string> = { main: 'Main', side: 'Side', dessert: 'Dessert', drinks: 'Drinks' };
export const SLOT_LABEL_PLURAL: Record<SlotKind, string> = { main: 'Mains', side: 'Sides', dessert: 'Desserts', drinks: 'Drinks' };

/** How many of each the table needs for this many people. */
export function slotCounts(people: number): Record<SlotKind, number> {
  return {
    main: Math.max(1, Math.round(people / 4)),
    side: Math.max(1, Math.round((people * 3) / 8)),
    dessert: Math.max(1, Math.round(people / 4)),
    drinks: people <= 10 ? 1 : 2,
  };
}

/** The set-up screen's note: "Two mains will feed eight. I'll keep an eye on who brings what." */
export function planNote(people: number): string {
  const mains = slotCounts(people).main;
  return `${capitalize(numberWord(mains))} ${mains === 1 ? 'main' : 'mains'} will feed ${numberWord(people)}. I'll keep an eye on who brings what.`;
}

/** Empty slots for a new potluck, in table order (mains, sides, desserts, drinks). */
export function emptySlots(people: number): Slot[] {
  const counts = slotCounts(people);
  const slots: Slot[] = [];
  for (const kind of ['main', 'side', 'dessert', 'drinks'] as const) {
    for (let i = 1; i <= counts[kind]; i += 1) slots.push({ id: `${kind}-${i}`, kind, claim: null });
  }
  return slots;
}

/** "Diets at the table: vegetarian, nut allergy." Empty string when there are none. */
export const dietLine = (diets: readonly PotluckDiet[]): string => (diets.length ? `Diets at the table: ${diets.map((d) => d.toLowerCase()).join(', ')}.` : '');

/** "Sunday, 6:00 pm, 8 people" */
export const whenLine = (p: Pick<Potluck, 'when' | 'people'>): string => `${p.when}, ${p.people} people`;

export const openSlots = (p: Potluck): Slot[] => p.slots.filter((s) => !s.claim);
export const takenCount = (p: Potluck): number => p.slots.length - openSlots(p).length;

// ---------------------------------------------------------------- reading a dish name

const NUTS = /\b(nuts?|peanuts?|almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|praline|marzipan|nutella|satay)\b/i;
const NUT_FREE = /\bnut[- ]free\b/i;
const MEAT = /\b(chicken|beef|pork|bacon|ham|lamb|turkey|duck|sausages?|chorizo|pepperoni|meatballs?|meatloaf|steak|ribs|brisket|fish|salmon|tuna|shrimp|prawns?|crab|wings)\b/i;
const VEG_WORD = /\b(veg(etable|etarian|gie|an)?s?|tofu|bean|lentil|chickpea|paneer|mushroom|cheese|eggplant|spinach)\b/i;

export const mentionsNuts = (dish: string): boolean => NUTS.test(dish) && !NUT_FREE.test(dish);
export const mentionsMeat = (dish: string): boolean => MEAT.test(dish);
/** A main we can trust to be meat-free from its name alone. */
export const looksVegetarian = (dish: string): boolean => !mentionsMeat(dish) && VEG_WORD.test(dish);

/** The warning to store on a claim, or null. */
export function claimWarning(dish: string, diets: readonly PotluckDiet[]): string | null {
  if (diets.includes('Nut allergy') && mentionsNuts(dish)) return 'Has nuts: one guest is allergic';
  if (diets.includes('Halal') && /\b(pork|bacon|ham|chorizo|pepperoni|wine|beer|rum)\b/i.test(dish)) return 'Not halal: one guest keeps halal';
  return null;
}

const wantsVegMain = (diets: readonly PotluckDiet[]): boolean => diets.includes('Vegetarian') || diets.includes('Vegan');

const hasVegMain = (p: Potluck): boolean => p.slots.some((s) => s.kind === 'main' && s.claim && looksVegetarian(s.claim.dish));

/** Mom's read of the table: gaps first, then allergy clashes, then what is still open. */
export function tableNote(p: Potluck): string {
  const claims = p.slots.filter((s): s is Slot & { claim: Claim } => s.claim != null);
  const open = openSlots(p);
  if (!claims.length) return 'Nobody has signed up yet. Send the link around and I will keep track.';

  const worries: string[] = [];
  let ask = '';
  if (wantsVegMain(p.diets) && !hasVegMain(p)) {
    worries.push('no vegetarian main yet');
    ask = open.some((s) => s.kind === 'main') ? "I'd ask the next person for a main without meat." : "I'd ask someone to bring a side that can stand in as a meal.";
  }
  const nutty = claims.find((s) => s.claim.warning?.startsWith('Has nuts'));
  if (nutty) {
    worries.push(`there are nuts in ${nutty.claim.name}'s ${nutty.claim.dish.toLowerCase()}`);
    ask = `I'd ask for a nut-free ${SLOT_LABEL[nutty.kind].toLowerCase()}.`;
  }
  const clash = claims.find((s) => s.claim.warning && s !== nutty);
  if (clash) {
    worries.push(`${clash.claim.name}'s ${clash.claim.dish.toLowerCase()} will not work for everyone`);
    ask = ask || `I'd ask for one more ${SLOT_LABEL[clash.kind].toLowerCase()} that everyone can have.`;
  }
  if (worries.length) return `${capitalize(worries.join(', and '))}. ${ask}`;

  if (!open.length) return 'Every spot is taken and the table looks balanced. Nicely done.';
  const kinds = [...new Set(open.map((s) => SLOT_LABEL[s.kind].toLowerCase()))];
  return `${capitalize(numberWord(open.length))} ${open.length === 1 ? 'spot is' : 'spots are'} still open: ${joinNice(kinds)}. Looking good so far.`;
}

/** The hint under the guest's spot picker, for the spot they have selected. */
export function slotHint(p: Potluck, slot: Slot): string {
  const sameKindOpen = openSlots(p).filter((s) => s.kind === slot.kind).length;
  const nutFree = p.diets.includes('Nut allergy') ? ' Keep it nut-free.' : '';
  if (slot.kind === 'main' && wantsVegMain(p.diets) && !hasVegMain(p)) return 'A vegetarian main is what the table is missing.';
  const label = (sameKindOpen === 1 ? SLOT_LABEL[slot.kind] : SLOT_LABEL_PLURAL[slot.kind]).toLowerCase();
  const count = capitalize(numberWord(sameKindOpen));
  if (slot.kind === 'drinks') return `Drinks are still open.${p.diets.includes('Halal') ? ' Keep them alcohol-free.' : ''}`;
  return `${count} ${label} ${sameKindOpen === 1 ? 'is' : 'are'} still open.${nutFree}`;
}
