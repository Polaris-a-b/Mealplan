/**
 * A complete local stand-in for the backend, used when no Supabase project is configured.
 * No network: dishes come from the demo catalogue, restaurants are sample data, and potlucks
 * and the pick count are kept on this device (see storage.ts).
 *
 * It behaves the way the real backend must: five picks a day on the free plan, a maps deep
 * link for free restaurant searches, the ranked list for supporters.
 */
import {
  ApiError,
  type Api,
  type DecideRequest,
  type DecideResponse,
  type FridgeIdeasRequest,
  type InventRequest,
  type PotluckClaimRequest,
  type PotluckReleaseRequest,
  type PotluckRemoveClaimRequest,
  type PotluckCreateRequest,
  type PotluckSuggestRequest,
  type RecipeRequest,
  type RestaurantsRequest,
  type RestaurantsResponse,
} from './api';
import type { RawStyle } from './catalogue';
import {
  avoids,
  CATALOGUE_SERVINGS,
  DISHES,
  findDish,
  fitsDiets,
  fridgeFit,
  toDishOption,
  toIngredients,
  type CatalogueDish,
} from './dishes';
import { capitalize, dayKey, joinNice, numberWord, slugify } from './format';
import { dishMapsUrl, mapsSearchUrl } from './links';
import { claimWarning, emptySlots, POTLUCK_MAX_PEOPLE, POTLUCK_MIN_PEOPLE, tableNote } from './potluck';
import { rankRestaurants } from './ranking';
import { storage } from './storage';
import {
  FREE_DAILY_PICKS,
  type Budget,
  type Diet,
  type FridgeIdea,
  type Ingredient,
  type Mood,
  type Plan,
  type Potluck,
  type PotluckSuggestion,
  type Recipe,
  type Restaurant,
  type SlotKind,
  type TasteProfile,
  type Usage,
} from './types';

// ---------------------------------------------------------------- plumbing

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** A short, slightly uneven pause so loading states are visible in the demo. */
const pause = (ms: number) => wait(ms + Math.random() * ms * 0.4);

const STORE_KEY = 'mk.mock.v1';

interface MockDb {
  plan: Plan;
  day: string;
  picks: number;
  potlucks: Record<string, Potluck>;
  /** Claim tokens by 'potluckId/slotId', so a guest can take their own claim back. */
  tokens: Record<string, string>;
  /** Ids of deleted potlucks, so a deleted sample does not come back on the next load. */
  gone: string[];
}

let db: MockDb | null = null;

async function load(): Promise<MockDb> {
  if (db) return db;
  let saved: Partial<MockDb> = {};
  try {
    const raw = await storage.getItem(STORE_KEY);
    if (raw) saved = JSON.parse(raw) as Partial<MockDb>;
  } catch {
    // Unreadable storage (private browsing, first run): start clean.
  }
  db = {
    plan: saved.plan === 'supporter' ? 'supporter' : 'free',
    day: typeof saved.day === 'string' ? saved.day : dayKey(),
    picks: typeof saved.picks === 'number' ? saved.picks : 0,
    potlucks: { ...seedPotlucks(), ...(saved.potlucks ?? {}) },
    tokens: saved.tokens ?? {},
    gone: Array.isArray(saved.gone) ? saved.gone : [],
  };
  for (const id of db.gone) delete db.potlucks[id];
  return db;
}

async function save(): Promise<void> {
  if (!db) return;
  try {
    await storage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {
    // Keep going in memory.
  }
}

function usageOf(d: MockDb): Usage {
  const today = dayKey();
  if (d.day !== today) {
    d.day = today;
    d.picks = 0;
  }
  return { plan: d.plan, day: d.day, picksToday: d.picks, cap: d.plan === 'free' ? FREE_DAILY_PICKS : null };
}

/** Deterministic pseudo-random numbers from a string, so sample restaurants stay put. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- decide

const MOOD_TEST: Record<Mood, (d: CatalogueDish) => boolean> = {
  Cozy: (d) => /cozy|warm/.test(d.keywords),
  Fresh: (d) => /fresh|light/.test(d.keywords),
  Spicy: (d) => /spicy/.test(d.keywords),
  Quick: (d) => d.minutes <= 20 || /quick/.test(d.keywords),
  Cheap: (d) => d.costCook <= 4.5,
  Healthy: (d) => /healthy/.test(d.keywords),
  Noodles: (d) => /noodle|pasta|ramen|udon|soba|spaghetti/.test(`${d.name} ${d.keywords}`.toLowerCase()),
  Comfort: (d) => /comfort|cheesy|hearty/.test(d.keywords),
};

const MOOD_PHRASE: Record<Mood, string> = {
  Cozy: 'something cozy',
  Fresh: 'something fresh',
  Spicy: 'some heat',
  Quick: 'something quick',
  Cheap: 'something cheap',
  Healthy: 'something healthy',
  Noodles: 'noodles',
  Comfort: 'comfort food',
};

const OUT_CAP: Record<Budget, number> = { 1: 18, 2: 32, 3: 60, 4: Number.POSITIVE_INFINITY };

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function reasonFor(d: CatalogueDish, req: DecideRequest): string {
  const moods = req.moods.filter((m) => MOOD_TEST[m](d));
  const uses = fridgeFit(d, req.fridge).uses.slice(0, 2);
  const first: string[] = [];
  if (moods.length) first.push(`You asked for ${joinNice(moods.slice(0, 2).map((m) => MOOD_PHRASE[m]))}`);
  if (uses.length) first.push(first.length ? `I see ${joinNice(uses)} in the fridge` : `I see ${joinNice(uses)} in the fridge, so part of this is already home`);
  const lead = first.length ? `${first.join(', and ')}.` : `It's a ${req.meal} that never lets anyone down.`;
  let tail = '';
  if (d.minutes <= req.taste.minutes) tail = `Done in your ${req.taste.minutes} minutes.`;
  else if (req.recent.length) tail = `A nice change from ${req.recent[0]}.`;
  else if (req.taste.diets.length) tail = `And it's ${joinNice(req.taste.diets.map((x) => x.toLowerCase()))}, the way you need it.`;
  return tail ? `${lead} ${tail}` : lead;
}

function chooseDishes(req: DecideRequest): CatalogueDish[] {
  const skip = (d: CatalogueDish) => req.exclude.some((n) => sameName(n, d.name));
  const recent = (d: CatalogueDish) => req.recent.some((n) => sameName(n, d.name));
  // Hard rules, in order of how firmly they hold: diet, won't-eat, already offered, eaten lately.
  const dietSafe = DISHES.filter((d) => fitsDiets(d, req.taste.diets));
  const tiers = [
    dietSafe.filter((d) => avoids(d, req.taste.avoid) && !skip(d) && !recent(d)),
    dietSafe.filter((d) => avoids(d, req.taste.avoid) && !skip(d)),
    dietSafe.filter((d) => avoids(d, req.taste.avoid)),
    dietSafe,
  ];
  const safe = tiers.find((t) => t.length >= 3) ?? tiers.find((t) => t.length > 0) ?? [...DISHES];
  // Soft rules: right meal and inside the time budget, relaxed if that leaves too few.
  const soft = [
    safe.filter((d) => d.meals[req.meal] && d.minutes <= req.taste.minutes),
    safe.filter((d) => d.meals[req.meal]),
    safe,
  ];
  const pool = soft.find((t) => t.length >= 3) ?? safe;
  const score = (d: CatalogueDish) =>
    req.moods.filter((m) => MOOD_TEST[m](d)).length * 4 +
    fridgeFit(d, req.fridge).uses.length * 1.5 +
    (d.minutes <= req.taste.minutes ? 1 : 0) +
    (d.costOut <= OUT_CAP[req.taste.budget] ? 1 : 0) +
    Math.random() * 2.5;
  return pool
    .map((d) => ({ d, s: score(d) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((x) => x.d);
}

// ---------------------------------------------------------------- recipes

const STEPS: Record<RawStyle, (main: string) => string[]> = {
  stirfry: (m) => [`Prep everything first: cut the ${m} into bite-size pieces, chop the vegetables and whisk the sauce ingredients together. Stir-fries move fast.`, 'Heat a wok or large skillet over high heat with a tablespoon of oil until shimmering.', `Sear the ${m} in a single layer until browned and just cooked through, then move it to a plate.`, 'Stir-fry the garlic, ginger and vegetables for 2 to 3 minutes until crisp-tender.', `Return the ${m}, pour in the sauce and toss until everything is glossy and hot.`, 'Taste, adjust the seasoning and serve right away.'],
  curry: (m) => ['Start the rice so it is ready when the curry is.', 'Warm oil in a heavy pot and cook the onion until soft and golden, about 6 minutes.', 'Add garlic, ginger and the spices or curry paste and stir for a minute until fragrant.', `Add the ${m} and the tomatoes or coconut milk, then bring to a gentle simmer.`, `Simmer 15 to 20 minutes, stirring now and then, until the ${m} is tender and the sauce has thickened.`, 'Season to taste, finish with fresh herbs and serve over the rice.'],
  soup: (m) => ['Heat a little oil or butter in a large pot over medium heat.', 'Soften the onion, garlic and aromatics for 5 minutes.', 'Pour in the broth or tomatoes and bring to a simmer.', `Add the ${m} and simmer until cooked through and the flavors meld, 10 to 20 minutes.`, 'Taste and season with salt, pepper and a squeeze of acid.', 'Ladle into warm bowls and top with herbs or your favorite garnish.'],
  bowl: (m) => ['Cook the rice or grain according to the package and keep it warm.', `Season and cook the ${m} until done, or prep it if it is served raw.`, 'Slice and prep all the vegetable toppings.', 'Stir together the sauce or dressing.', `Build the bowls: grain first, then the ${m} and toppings in neat sections.`, 'Drizzle with sauce, sprinkle with seeds or herbs and dig in.'],
  salad: (m) => [`Season the ${m} and cook it in a hot pan, 5 to 6 minutes per side, then let it rest.`, 'Wash, dry and chop the greens.', 'Toss the greens with the dressing and a squeeze of lemon.', `Slice the ${m} and lay it over the salad.`, 'Finish with cheese, croutons or crunchy toppings and serve.'],
  bake: (m) => ['Preheat the oven to 450°F (230°C).', `Prep the ${m} and the other ingredients, tossing with olive oil, salt and pepper.`, 'Arrange everything on a sheet pan or baking stone in a single layer.', 'Bake until golden and cooked through, rotating the pan halfway.', 'Rest for 5 minutes, then finish with fresh herbs, lemon or basil.', 'Slice or plate and serve hot.'],
  pasta: (m) => ['Bring a big pot of well-salted water to a boil.', 'Cook the pasta until al dente, saving a cup of the pasta water before draining.', `Meanwhile, cook the ${m} in a wide skillet and prepare the sauce.`, 'Toss the drained pasta into the skillet with the sauce, loosening with splashes of pasta water.', 'Finish with cheese and plenty of black pepper and serve immediately.'],
  wrap: (m) => ['Prep the crunchy fillings: slice the vegetables and quick-pickle anything that needs it.', `Season and cook the ${m} until golden and cooked through.`, 'Stir together the sauce.', 'Warm the tortillas, bread or wraps so they are soft and pliable.', `Fill with the ${m}, vegetables and sauce, then roll or fold.`, 'Serve right away with lime wedges or extra sauce.'],
  grill: (m) => [`Pat the ${m} dry and season generously, or marinate if you have time.`, 'Heat a grill or heavy skillet over medium-high heat until very hot.', `Cook the ${m} 3 to 5 minutes per side to your liking.`, 'Let it rest 5 minutes while you finish the sides.', 'Plate with the sides and spoon over any pan juices or sauce.'],
  skillet: (m) => ['Heat a large skillet over medium heat with a little oil or butter.', 'Cook the onion, garlic and vegetables until soft.', `Add the ${m} and cook, stirring, until done.`, 'Add the remaining ingredients and cook until everything comes together.', 'Finish with cheese or fresh herbs and serve straight from the pan.'],
};

const DIET_SWAPS: Record<Diet, string> = {
  Vegetarian: 'swap the meat or fish for extra-firm tofu or chickpeas',
  Vegan: 'use tofu or beans for any meat and olive oil or coconut milk for dairy',
  'Gluten-free': 'use gluten-free pasta, bread or tortillas and tamari instead of soy sauce',
  'Dairy-free': 'use olive oil instead of butter and skip the cheese',
  Halal: 'use halal-certified meat and skip any pork or wine',
  'Low-carb': 'skip the rice, noodles, bread or potatoes and serve it over greens',
};

const TIPS: Record<string, string> = {
  'pad-thai': 'No tamarind? I use two parts lime juice to one part brown sugar. It gets you close.',
};

function shoppingNote(ingredients: Ingredient[]): string {
  const have = ingredients.filter((i) => i.have).length;
  const buy = ingredients.length - have;
  if (!buy) return "You've got everything already. No shopping tonight.";
  if (!have) return "You'll need to shop for all of it this time. It's worth the trip.";
  return `You've already got ${numberWord(have)} of these. The other ${numberWord(buy)} you'll need to pick up.`;
}

function recipeFor(d: CatalogueDish, req: Pick<RecipeRequest, 'kind' | 'fridge' | 'taste'>): Recipe {
  const ingredients = toIngredients(d, req.fridge);
  const swaps = req.taste.diets.filter((x) => !d.diets.includes(x));
  const tip =
    req.kind === 'write' && swaps.length
      ? `To keep it ${swaps[0].toLowerCase()}, ${DIET_SWAPS[swaps[0]]}.`
      : (TIPS[d.id] ?? 'Taste as you go. A pinch of salt or a squeeze of lemon at the end makes everything brighter.');
  return {
    title: d.name,
    kind: req.kind,
    servings: CATALOGUE_SERVINGS,
    minutes: d.minutes,
    ingredients,
    steps: d.steps ?? STEPS[d.style](d.main),
    note: shoppingNote(ingredients),
    tip,
    // Sample attribution: the real backend returns the page the recipe actually came from.
    source: req.kind === 'find' ? { name: 'TheMealDB (sample)', url: 'https://www.themealdb.com' } : null,
  };
}

function improvised(title: string, fridge: readonly string[], minutes: number, kind: Recipe['kind'], onlyFridge: boolean): Recipe {
  const mine = fridge.slice(0, 8);
  const ingredients: Ingredient[] = [
    ...mine.map((name) => ({ qty: null, unit: 'some', name, have: true })),
    ...(onlyFridge ? [] : [{ qty: 1, unit: '', name: 'onion', have: false }, { qty: 3, unit: 'cloves', name: 'garlic', have: false }]),
    { qty: 2, unit: 'tbsp', name: 'oil', have: true },
    { qty: null, unit: 'to taste', name: 'salt and pepper', have: true },
  ];
  const main = mine[0] ?? 'main ingredient';
  return {
    title,
    kind,
    servings: CATALOGUE_SERVINGS,
    minutes: Math.max(15, Math.min(45, minutes)),
    ingredients,
    steps: [
      `Get everything out and cut it to about the same size so it cooks evenly. Start with the ${main}.`,
      'Heat the oil in your widest skillet over medium-high heat until it shimmers.',
      `Cook the ${main} first, without crowding the pan, until it takes on some color.`,
      mine.length > 1 ? `Add ${joinNice(mine.slice(1))}, the slowest-cooking first, and keep things moving for a few minutes.` : 'Keep it moving for a few minutes until it is cooked through.',
      'Season with salt and pepper, taste, and adjust. A squeeze of something sour at the end helps if you have it.',
      'Serve it straight from the pan while it is hot.',
    ],
    // A dish outside the sample catalogue: say plainly that this is a stand-in, not that dish.
    note: onlyFridge
      ? 'Nothing to buy. This is all yours already, so let us not waste it.'
      : `I don't have ${title} written down in this sample kitchen, so here is a simple skillet from your fridge instead. Once the real kitchen is connected I write the dish itself.`,
    tip: 'If anything looks dry, a splash of water in the pan loosens it right up.',
    source: null,
  };
}

// ---------------------------------------------------------------- restaurants

interface SamplePlace {
  name: string;
  rating: number;
  reviews: number;
  price: Budget;
  km: number;
  open: boolean;
  why: string;
}

/** The prototype's sample places for Thai food. */
const THAI_PLACES: SamplePlace[] = [
  { name: 'Pad Thai House', rating: 4.7, reviews: 1240, price: 2, km: 0.65, open: true, why: 'A proven crowd favorite and an eight-minute walk. Reviewers keep naming the pad thai.' },
  { name: 'Lemongrass Kitchen', rating: 4.6, reviews: 2010, price: 2, km: 1.4, open: true, why: 'The most-reviewed Thai spot in range, and it holds its rating.' },
  { name: 'Little Bangkok Noodle Bar', rating: 4.8, reviews: 310, price: 3, km: 2.2, open: true, why: 'Highest raw rating nearby, with a pricier menu.' },
  { name: 'Siam Eatery', rating: 4.5, reviews: 640, price: 1, km: 2.7, open: true, why: 'The cheapest good option in range.' },
  { name: 'Tuk Tuk Canteen', rating: 4.9, reviews: 6, price: 2, km: 0.9, open: false, why: 'Brand new, so only a handful of reviews so far.' },
  { name: 'Basil Table', rating: 4.4, reviews: 880, price: 2, km: 4.3, open: true, why: 'Solid, and worth it if you are already heading that way.' },
];

const NAME_PARTS: Record<string, string[]> = {
  Indian: ['Saffron', 'Masala', 'Tandoor', 'Spice Route', 'Chai'],
  Italian: ['Nonna', 'Trattoria', 'Basilico', 'Forno', 'Piccolo'],
  Mexican: ['Cantina', 'Casa Verde', 'El Sol', 'Lime', 'Agave'],
  Japanese: ['Sakura', 'Umami', 'Koi', 'Hinoki', 'Tsuki'],
  Vietnamese: ['Saigon', 'Lotus', 'Mekong', 'Banh', 'Hanoi'],
  Korean: ['Seoul', 'Kimchi', 'Hanok', 'Gochu', 'Bap'],
  Chinese: ['Jade', 'Dragon', 'Red Door', 'Golden Wok', 'Panda'],
  American: ['Liberty', 'Main Street', 'Blue Plate', 'Hometown', 'Corner'],
  'Middle Eastern': ['Sumac', 'Cedar', 'Olive Tree', 'Oasis', 'Zaatar'],
  Greek: ['Olympia', 'Santorini', 'Athena', 'Mykonos', 'Opa'],
  French: ['Le Petit', 'Chez Margot', 'La Belle', 'Maison', 'Lumiere'],
  Mediterranean: ['Olive Grove', 'Azure', 'Cypress', 'Aegean', 'Sea Salt'],
  default: ['Golden', 'Lucky', 'Blue Door', 'Happy Fork', 'Copper Pot', 'Little Spoon', 'Harvest', 'Wild Thyme', 'Northside'],
};
const NAME_SUFFIX = ['Kitchen', 'House', 'Eatery', 'Bistro', 'Table', 'Bar & Grill', 'Canteen'];
const STREETS = ['Queen St W', 'King St E', 'Dundas St W', 'College St', 'Spadina Ave', 'Yonge St', 'Bloor St W', 'Ossington Ave', 'Danforth Ave'];
const SAMPLE_AREA = 'Queen St W, Toronto';

/**
 * The neighbourhood the sample restaurants sit in. The demo offers it as a search centre when
 * the device will not share a location (a sandboxed web frame never does), so the supporter's
 * ranked list can still be seen. Only used on the mock.
 */
export const DEMO_PLACE = { lat: 43.6475, lng: -79.4, label: SAMPLE_AREA } as const;

function samplePlaces(req: RestaurantsRequest): SamplePlace[] {
  const dish = findDish(req.dish) ?? findDish(req.searchTerm);
  if (dish?.cuisine === 'Thai' || /thai/i.test(req.searchTerm)) return THAI_PLACES;
  const rand = seeded(req.searchTerm.toLowerCase());
  const parts = [...(NAME_PARTS[dish?.cuisine ?? ''] ?? []), ...NAME_PARTS.default];
  const term = req.searchTerm.split(/\s+/).filter(Boolean).map(capitalize).join(' ');
  return Array.from({ length: 7 }, (_, i) => {
    const part = parts.splice(Math.floor(rand() * Math.min(parts.length, 5)), 1)[0] ?? 'Corner';
    const name = i === 0 ? `${term} ${['Corner', 'House', 'Spot'][Math.floor(rand() * 3)]}` : `${part} ${NAME_SUFFIX[Math.floor(rand() * NAME_SUFFIX.length)]}`;
    const rating = Math.round((4.0 + rand() * 0.9) * 10) / 10;
    const reviews = i === 3 ? 4 + Math.floor(rand() * 12) : Math.round(40 + rand() * rand() * 2200);
    const price = (1 + Math.floor(rand() * 3)) as Budget;
    const km = Math.round((0.3 + rand() * 4.4) * 100) / 100;
    return { name, rating, reviews, price, km, open: rand() > 0.15, why: '' };
  });
}

function whyFor(p: SamplePlace, term: string): string {
  if (p.why) return p.why;
  if (p.reviews < 30) return 'New on the block, so only a handful of reviews so far.';
  if (p.reviews >= 800) return `A proven favorite. A lot of people have eaten here and still rate it ${p.rating.toFixed(1)}.`;
  if (p.km < 0.8) return `Close enough to walk, about ${Math.max(1, Math.round((p.km * 1000) / 80))} minutes, and well liked for ${term}.`;
  if (p.price === 1) return 'The cheapest good option in range.';
  return `A solid local pick for ${term}.`;
}

// ---------------------------------------------------------------- potlucks

function seedPotlucks(): Record<string, Potluck> {
  const at = '2026-01-04T17:00:00.000Z';
  const claim = (name: string, dish: string) => ({ name, dish, warning: claimWarning(dish, ['Vegetarian', 'Nut allergy']), at });
  const p: Potluck = {
    id: 'sunday-at-mayas',
    occasion: "Sunday potluck at Maya's",
    when: 'Sunday, 6:00 pm',
    people: 8,
    diets: ['Vegetarian', 'Nut allergy'],
    hostName: 'Maya',
    slots: [
      { id: 'main-1', kind: 'main', claim: claim('Maya', 'Baked ziti') },
      { id: 'main-2', kind: 'main', claim: null },
      { id: 'side-1', kind: 'side', claim: claim('Jordan', 'Garlic bread') },
      { id: 'side-2', kind: 'side', claim: null },
      { id: 'side-3', kind: 'side', claim: null },
      { id: 'dessert-1', kind: 'dessert', claim: claim('Priya', 'Brownies') },
      { id: 'dessert-2', kind: 'dessert', claim: claim('Sam', 'Peanut butter cookies') },
      { id: 'drinks-1', kind: 'drinks', claim: claim('Leo', 'Lemonade and iced tea') },
    ],
    note: '',
    createdAt: at,
  };
  p.note = tableNote(p);
  return { [p.id]: p };
}

const IDEAS: Record<SlotKind, PotluckSuggestion[]> = {
  main: [
    { dish: 'Vegetable lasagna', why: 'Vegetarian, no nuts, and it travels well.' },
    { dish: 'Chickpea coconut curry', why: 'Vegetarian and nut-free, and it stays warm in the pot.' },
    { dish: 'Stuffed peppers', why: 'No meat, no nuts, and they are easy to pass around.' },
  ],
  side: [
    { dish: 'Roasted carrots with honey', why: 'Everyone can eat it, and it is good at room temperature.' },
    { dish: 'Green salad with lemon', why: 'Fresh next to the mains, and no nuts in the dressing.' },
    { dish: 'Herbed rice', why: 'Goes with every main and feeds a crowd for cheap.' },
  ],
  dessert: [
    { dish: 'Lemon bars', why: 'No nuts, easy to cut into squares, and they keep in the car.' },
    { dish: 'Fruit salad with mint', why: 'Everyone can eat it, and it is welcome after a heavy table.' },
    { dish: 'Oatmeal raisin cookies', why: 'Nut-free and easy to make a double batch.' },
  ],
  drinks: [
    { dish: 'Lemonade and iced tea', why: 'Everyone drinks one or the other.' },
    { dish: 'Sparkling water with citrus', why: 'Light, and nobody has to skip it.' },
    { dish: 'Hibiscus iced tea', why: 'Pretty in a jug and no alcohol.' },
  ],
};

const requireText = (value: string, what: string): string => {
  const v = value.trim();
  if (!v) throw new ApiError('bad_request', `I need ${what} first.`);
  return v;
};

const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// ---------------------------------------------------------------- the mock

export const mockApi: Api = {
  async decide(req: DecideRequest): Promise<DecideResponse> {
    await pause(650);
    const d = await load();
    const usage = usageOf(d);
    if (usage.cap != null && usage.picksToday >= usage.cap) {
      throw new ApiError('cap_reached', "That's five picks today, and that's my limit on the free plan. I'll have fresh ideas tomorrow.");
    }
    const [first, ...others] = chooseDishes(req);
    d.picks += 1;
    await save();
    return {
      dish: { ...toDishOption(first, reasonFor(first, req)), alternates: others.map((o) => toDishOption(o, reasonFor(o, req))) },
      usage: usageOf(d),
    };
  },

  async recipe(req: RecipeRequest): Promise<Recipe> {
    await pause(req.kind === 'find' ? 800 : 550);
    const name = requireText(req.dish, 'to know which dish');
    const dish = findDish(name);
    if (dish) return recipeFor(dish, req);
    return improvised(capitalize(name), req.fridge, req.taste.minutes, req.kind, false);
  },

  async restaurants(req: RestaurantsRequest): Promise<RestaurantsResponse> {
    await pause(600);
    const d = await load();
    const term = requireText(req.searchTerm || req.dish, 'to know which dish');
    const base: RestaurantsResponse = { access: 'maps-link', mapsUrl: dishMapsUrl(term), area: req.near ? 'your location' : '', restaurants: [] };
    if (d.plan !== 'supporter') return base;
    // Like the real backend: with no search centre there is nothing to rank.
    if (!req.near) return { ...base, access: 'ranked' };
    const places = samplePlaces({ ...req, searchTerm: term });
    const rand = seeded(`${term}|streets`);
    const candidates: Omit<Restaurant, 'score'>[] = places.map((p) => ({
      id: slugify(p.name),
      name: p.name,
      rating: p.rating,
      reviews: p.reviews,
      price: p.price,
      distance: Math.round(p.km * 1000),
      open: p.open,
      why: whyFor(p, term),
      address: `${100 + Math.floor(rand() * 900)} ${STREETS[Math.floor(rand() * STREETS.length)]}`,
      mapsUrl: mapsSearchUrl(`${p.name} ${SAMPLE_AREA}`),
    }));
    return { ...base, access: 'ranked', restaurants: rankRestaurants(candidates, { budget: req.budget, radiusMeters: req.radiusKm * 1000, openNow: req.openNow }) };
  },

  async fridgeIdeas(req: FridgeIdeasRequest): Promise<FridgeIdea[]> {
    await pause(350);
    if (!req.fridge.length) return [];
    return ideasFor(req.fridge, req.taste)
      .slice(0, req.limit ?? 3)
      .map(({ dish, fit }) => ({
        id: dish.id,
        name: dish.name,
        minutes: dish.minutes,
        uses: fit.uses,
        missing: fit.missing,
        total: fit.total,
        dish: toDishOption(dish, fit.missing.length ? `It uses your ${joinNice(fit.uses.slice(0, 3))}, so the shopping list stays short.` : `You have everything for this already: ${joinNice(fit.uses.slice(0, 3))} and the rest.`),
      }));
  },

  async inventFromFridge(req: InventRequest): Promise<Recipe> {
    await pause(800);
    if (!req.fridge.length) throw new ApiError('bad_request', 'Tell me what is in the fridge first, even if it is not much.');
    const ready = ideasFor(req.fridge, req.taste).find((x) => x.fit.missing.length === 0);
    if (ready) return recipeFor(ready.dish, { kind: 'write', fridge: req.fridge, taste: req.taste });
    const title = `${capitalize(req.fridge[0])} skillet${req.fridge.length > 1 ? ` with ${joinNice(req.fridge.slice(1, 3))}` : ''}`;
    return improvised(title, req.fridge, req.taste.minutes, 'write', true);
  },

  async potluckCreate(req: PotluckCreateRequest): Promise<Potluck> {
    await pause(500);
    const occasion = requireText(req.occasion, 'a name for the occasion');
    const people = Math.max(POTLUCK_MIN_PEOPLE, Math.min(POTLUCK_MAX_PEOPLE, Math.round(req.people)));
    const d = await load();
    const base = slugify(occasion) || 'potluck';
    let id = '';
    do id = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    while (d.potlucks[id]);
    const p: Potluck = {
      id,
      occasion,
      when: req.when.trim(),
      people,
      diets: [...req.diets],
      hostName: req.hostName.trim(),
      slots: emptySlots(people),
      note: '',
      createdAt: new Date().toISOString(),
    };
    p.note = tableNote(p);
    d.potlucks[id] = p;
    await save();
    return copy(p);
  },

  async potluckGet(id: string): Promise<Potluck> {
    await pause(300);
    const d = await load();
    const p = d.potlucks[id];
    if (!p) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    return copy(p);
  },

  async potluckClaim(req: PotluckClaimRequest): Promise<Potluck> {
    await pause(450);
    const d = await load();
    const p = d.potlucks[req.potluckId];
    if (!p) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    const dish = requireText(req.dish, 'to know what you are bringing');
    const name = requireText(req.name, 'your name');
    const slot = p.slots.find((s) => s.id === req.slotId);
    if (!slot) throw new ApiError('not_found', "That spot isn't on the table plan.");
    if (slot.claim) throw new ApiError('slot_taken', `${slot.claim.name} got to that spot first. Pick another one.`);
    slot.claim = { name, dish, warning: claimWarning(dish, p.diets), at: new Date().toISOString() };
    if (req.token) d.tokens[`${p.id}/${slot.id}`] = req.token;
    p.note = tableNote(p);
    await save();
    return copy(p);
  },

  async potluckRelease(req: PotluckReleaseRequest): Promise<Potluck> {
    await pause(350);
    const d = await load();
    const p = d.potlucks[req.potluckId];
    if (!p) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    const slot = p.slots.find((s) => s.id === req.slotId);
    const key = `${p.id}/${req.slotId}`;
    if (!slot?.claim || !req.token || d.tokens[key] !== req.token) {
      throw new ApiError('bad_request', "I can't tell that this one is yours. Ask the host to take it off the list.");
    }
    slot.claim = null;
    delete d.tokens[key];
    p.note = tableNote(p);
    await save();
    return copy(p);
  },

  // The mock has no accounts, so whoever is using this browser counts as the host.
  async potluckRemoveClaim(req: PotluckRemoveClaimRequest): Promise<Potluck> {
    await pause(350);
    const d = await load();
    const p = d.potlucks[req.potluckId];
    if (!p) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    const slot = p.slots.find((s) => s.id === req.slotId);
    if (!slot) throw new ApiError('not_found', "That spot isn't on the table plan.");
    slot.claim = null;
    delete d.tokens[`${p.id}/${slot.id}`];
    p.note = tableNote(p);
    await save();
    return copy(p);
  },

  async potluckDelete(id: string): Promise<void> {
    await pause(350);
    const d = await load();
    if (!d.potlucks[id]) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    delete d.potlucks[id];
    for (const key of Object.keys(d.tokens)) if (key.startsWith(`${id}/`)) delete d.tokens[key];
    if (!d.gone.includes(id)) d.gone.push(id);
    await save();
  },

  async potluckSuggest(req: PotluckSuggestRequest): Promise<PotluckSuggestion> {
    await pause(450);
    const d = await load();
    const p = d.potlucks[req.potluckId];
    if (!p) throw new ApiError('not_found', "I can't find that potluck. Check the link with whoever sent it.");
    const slot = p.slots.find((s) => s.id === req.slotId);
    if (!slot) throw new ApiError('not_found', "That spot isn't on the table plan.");
    const taken = p.slots.flatMap((s) => (s.claim ? [s.claim.dish.toLowerCase()] : []));
    const ideas = IDEAS[slot.kind].filter((i) => !taken.includes(i.dish.toLowerCase()));
    const list = ideas.length ? ideas : IDEAS[slot.kind];
    return list[Math.abs(Math.trunc(req.turn)) % list.length];
  },

  async usage(): Promise<Usage> {
    const d = await load();
    const u = usageOf(d);
    await save();
    return u;
  },

  async devSetPlan(plan: Plan): Promise<Usage> {
    const d = await load();
    d.plan = plan;
    await save();
    return usageOf(d);
  },

  async devReset(): Promise<void> {
    db = null;
    await storage.removeItem(STORE_KEY);
  },
};

/** Catalogue dishes that use the fridge, fewest things to buy first, then most fridge items used. */
function ideasFor(fridge: readonly string[], taste: TasteProfile) {
  return DISHES.filter((dish) => fitsDiets(dish, taste.diets) && avoids(dish, taste.avoid))
    .map((dish) => ({ dish, fit: fridgeFit(dish, fridge) }))
    .filter((x) => x.fit.uses.length > 0)
    .sort((a, b) => a.fit.missing.length - b.fit.missing.length || b.fit.uses.length - a.fit.uses.length || a.dish.minutes - b.dish.minutes);
}
