/** Typed hooks over the store. Each returns plain data plus the actions for that slice. */
import { useEffect, useState } from 'react';
import { AppState as NativeAppState } from 'react-native';

import {
  api,
  storage,
  dayKey,
  daysAgo,
  errorMessage,
  FREE_DAILY_PICKS,
  isApiError,
  newId,
  splitList,
  type Autopilot,
  type Diet,
  type Dish,
  type DishOption,
  type LogEntry,
  type LogHow,
  type Meal,
  type Mood,
  type Plan,
  type PotluckRef,
  type Prefs,
  type TasteProfile,
} from '@/data';

import { STORE_KEY, useStore, type AppState, type CurrentPick } from './store';

/** False until saved state has loaded (the root layout holds the splash until then). */
export const useHydrated = (): boolean => useStore().hydrated;

/** 'lunch' before 3 pm, 'dinner' after. */
export const mealForNow = (now: Date = new Date()): Meal => (now.getHours() < 15 ? 'lunch' : 'dinner');

/** The slice of prefs the backend needs. */
export const tasteOf = (prefs: Prefs): TasteProfile => ({
  diets: prefs.diets,
  avoid: splitList(prefs.avoid),
  budget: prefs.budget,
  minutes: prefs.minutes,
});

/** Dish names eaten in the last week, newest first, without repeats. */
export const recentDishes = (log: readonly LogEntry[]): string[] => {
  const since = daysAgo(7);
  return [...new Set(log.filter((e) => e.day >= since).map((e) => e.dish))];
};

// ---------------------------------------------------------------- prefs

export interface PrefsApi {
  prefs: Prefs;
  /** Ready to send to the Api as `taste`. */
  taste: TasteProfile;
  setPrefs: (patch: Partial<Prefs>) => void;
  toggleDiet: (diet: Diet) => void;
  setAutopilot: (patch: Partial<Autopilot>) => void;
}

export function usePrefs(): PrefsApi {
  const { state, dispatch } = useStore();
  const { prefs } = state;
  return {
    prefs,
    taste: tasteOf(prefs),
    setPrefs: (patch) => dispatch({ type: 'prefs/patch', patch }),
    toggleDiet: (diet) =>
      dispatch({ type: 'prefs/patch', patch: { diets: prefs.diets.includes(diet) ? prefs.diets.filter((d) => d !== diet) : [...prefs.diets, diet] } }),
    setAutopilot: (patch) => dispatch({ type: 'prefs/patch', patch: { autopilot: { ...prefs.autopilot, ...patch } } }),
  };
}

// ---------------------------------------------------------------- fridge

export interface FridgeApi {
  items: string[];
  /** Trims and lower-cases. Returns false when blank or already there. */
  add: (text: string) => boolean;
  remove: (item: string) => void;
  clear: () => void;
}

export function useFridge(): FridgeApi {
  const { state, dispatch } = useStore();
  return {
    items: state.fridge,
    add: (text) => {
      // "rice, eggs, spinach" is three things, the way people type a list.
      const items = [...new Set(text.split(/[,;\n]+/).map((x) => x.trim().toLowerCase()))].filter((x) => x && !state.fridge.includes(x));
      items.forEach((item) => dispatch({ type: 'fridge/add', item }));
      return items.length > 0;
    },
    remove: (item) => dispatch({ type: 'fridge/remove', item }),
    clear: () => dispatch({ type: 'fridge/set', items: [] }),
  };
}

// ---------------------------------------------------------------- week log

export interface WeekSummary {
  meals: number;
  cooked: number;
  ateOut: number;
  /** Dollars kept by cooking, summed. */
  saved: number;
}

export interface LogDishOptions {
  /** Defaults to the current pick's meal, else the time of day. */
  meal?: Meal;
  /** Restaurant name, when eaten out. */
  place?: string;
  /** Overrides the dish's estimate. */
  cost?: number;
}

export interface LogApi {
  /** Everything logged, newest first. */
  entries: LogEntry[];
  /** The last seven days, newest first. */
  week: LogEntry[];
  summary: WeekSummary;
  /** Dish names from the last week, for "not again". */
  recent: string[];
  /** Log a dish as cooked or eaten out, with cost and savings worked out from the dish. */
  logDish: (dish: DishOption, how: LogHow, options?: LogDishOptions) => LogEntry;
  add: (entry: Omit<LogEntry, 'id' | 'at'>) => LogEntry;
  remove: (id: string) => void;
}

export function useLog(): LogApi {
  const { state, dispatch } = useStore();
  const since = daysAgo(6);
  const week = state.log.filter((e) => e.day >= since);
  const add = (entry: Omit<LogEntry, 'id' | 'at'>): LogEntry => {
    const full: LogEntry = { ...entry, id: newId(), at: new Date().toISOString() };
    dispatch({ type: 'log/add', entry: full });
    return full;
  };
  return {
    entries: state.log,
    week,
    summary: {
      meals: week.length,
      cooked: week.filter((e) => e.how === 'cooked').length,
      ateOut: week.filter((e) => e.how === 'ate-out').length,
      saved: week.reduce((sum, e) => sum + e.saved, 0),
    },
    recent: recentDishes(state.log),
    add,
    logDish: (dish, how, options = {}) =>
      add({
        day: dayKey(),
        meal: options.meal ?? state.current?.meal ?? mealForNow(),
        dish: dish.name,
        how,
        place: how === 'ate-out' ? (options.place ?? null) : null,
        cost: options.cost ?? (how === 'cooked' ? dish.costs.cook : dish.costs.out),
        saved: how === 'cooked' ? Math.max(0, dish.costs.out - dish.costs.cook) : 0,
      }),
    remove: (id) => dispatch({ type: 'log/remove', id }),
  };
}

// ---------------------------------------------------------------- usage

export interface UsageApi {
  plan: Plan;
  isSupporter: boolean;
  /** Picks used today (0 again after midnight). */
  picksToday: number;
  /** Daily cap, or null for supporters. */
  cap: number | null;
  /** Picks left today, or null when there is no cap. */
  picksLeft: number | null;
  canPick: boolean;
  /** Ask the backend again (after a purchase, on app focus). */
  refresh: () => Promise<void>;
  /** Mock only: flips the plan for a demo. Returns false when the backend owns the plan. */
  setPlan: (plan: Plan) => Promise<boolean>;
}

const usageToday = (state: AppState) => {
  const u = state.usage;
  const picksToday = u.day === dayKey() ? u.picksToday : 0;
  const cap = u.plan === 'supporter' ? null : (u.cap ?? FREE_DAILY_PICKS);
  return { plan: u.plan, picksToday, cap, picksLeft: cap == null ? null : Math.max(0, cap - picksToday) };
};

export function useUsage(): UsageApi {
  const { state, dispatch } = useStore();
  const u = usageToday(state);
  return {
    ...u,
    isSupporter: u.plan === 'supporter',
    canPick: u.picksLeft == null || u.picksLeft > 0,
    refresh: async () => {
      try {
        dispatch({ type: 'usage/set', usage: await api.usage() });
      } catch {
        // Offline: keep showing the last known numbers.
      }
    },
    setPlan: async (plan) => {
      if (!api.devSetPlan) return false;
      dispatch({ type: 'usage/set', usage: await api.devSetPlan(plan) });
      return true;
    },
  };
}

/**
 * Call once in the tabs layout: syncs usage with the backend after the store has loaded, and
 * again every time the app comes back to the front (on the web: when the page becomes visible).
 * That second sync is what rolls the count over after midnight and picks up a plan change.
 *
 * It is deliberately not in the root layout: a guest opening a potluck link must not sign in.
 */
export function useUsageSync(): void {
  const { hydrated, dispatch } = useStore();
  useEffect(() => {
    if (!hydrated) return;
    let alive = true;
    const sync = () => {
      api
        .usage()
        .then((usage) => {
          if (alive) dispatch({ type: 'usage/set', usage });
        })
        .catch(() => undefined);
    };
    sync();
    const subscription = NativeAppState.addEventListener('change', (status) => {
      if (status === 'active') sync();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, [hydrated, dispatch]);
}

// ---------------------------------------------------------------- current dish

export interface CurrentDishApi {
  /** The pick with its meal, moods and day; null before the first pick. */
  current: CurrentPick | null;
  /** Shortcut for current.dish. */
  dish: Dish | null;
  /** Swap the pick for one of its alternates (free: no backend call, no pick counted). */
  chooseAlternate: (id: string) => void;
  /** Put a dish on the table without a pick. Replaces today's pick, so use it sparingly. */
  setDish: (dish: DishOption, meal?: Meal) => void;
  clear: () => void;
}

export function useCurrentDish(): CurrentDishApi {
  const { state, dispatch } = useStore();
  const { current } = state;
  return {
    current,
    dish: current?.dish ?? null,
    chooseAlternate: (id) => {
      if (!current) return;
      const next = current.dish.alternates.find((a) => a.id === id);
      if (!next) return;
      const { alternates, ...previous } = current.dish;
      dispatch({ type: 'current/set', pick: { ...current, dish: { ...next, alternates: [...alternates.filter((a) => a.id !== id), previous] } } });
    },
    setDish: (dish, meal) =>
      dispatch({ type: 'current/set', pick: { dish: { ...dish, alternates: [] }, meal: meal ?? mealForNow(), moods: [], offered: [dish.name], day: dayKey() } }),
    clear: () => dispatch({ type: 'current/set', pick: null }),
  };
}

// ---------------------------------------------------------------- deciding

export interface DecideOptions {
  meal: Meal;
  moods: Mood[];
  /** True for "Something else entirely": skip everything already offered this round. */
  another?: boolean;
}

/** How a pick went. `error` is anything but the daily cap: the Trouble screen handles it. */
export type DecideResult = { ok: true; dish: Dish } | { ok: false; reason: 'busy' | 'cap' | 'error'; message: string };

export interface DecideApi {
  /**
   * Ask for a pick using the stored prefs, fridge and week log. Counts one pick, but only when
   * it succeeds. On success the dish becomes the current dish; on failure `error` is set and
   * nothing about today's picks changes.
   */
  decide: (options: DecideOptions) => Promise<DecideResult>;
  busy: boolean;
  /** A sentence to show, or null. */
  error: string | null;
  /** True when the last failure was the daily cap. */
  capReached: boolean;
  clearError: () => void;
}

/** How many already-offered names the decide function reads (supabase/functions/decide). */
const MAX_EXCLUDE = 12;

export function useDecide(): DecideApi {
  const { state, dispatch } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The day the backend last said "no more picks", so the block lifts by itself after midnight. */
  const [capDay, setCapDay] = useState<string | null>(null);

  const decide = async ({ meal, moods, another = false }: DecideOptions): Promise<DecideResult> => {
    if (busy) return { ok: false, reason: 'busy', message: '' };
    setBusy(true);
    setError(null);
    setCapDay(null);
    try {
      const offered = another && state.current ? state.current.offered : [];
      const { dish, usage } = await api.decide({
        meal,
        moods,
        taste: tasteOf(state.prefs),
        fridge: state.fridge,
        recent: recentDishes(state.log),
        // The backend reads at most this many, so send the latest ones.
        exclude: offered.slice(-MAX_EXCLUDE),
      });
      const names = [dish.name, ...dish.alternates.map((a) => a.name)];
      dispatch({ type: 'current/set', usage, pick: { dish, meal, moods, offered: [...new Set([...offered, ...names])], day: dayKey() } });
      return { ok: true, dish };
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      if (isApiError(e) && e.code === 'cap_reached') {
        setCapDay(dayKey());
        api
          .usage()
          .then((usage) => dispatch({ type: 'usage/set', usage }))
          .catch(() => undefined);
        return { ok: false, reason: 'cap', message };
      }
      // A failed pick is not counted: the stored usage is left exactly as it was.
      return { ok: false, reason: 'error', message };
    } finally {
      setBusy(false);
    }
  };

  return { decide, busy, error, capReached: capDay === dayKey(), clearError: () => setError(null) };
}

// ---------------------------------------------------------------- potlucks

export interface PotlucksApi {
  /** Potlucks this device set up or joined, newest first. */
  potlucks: PotluckRef[];
  hosted: PotluckRef[];
  /** Add or update (same id replaces). */
  remember: (ref: PotluckRef) => void;
  forget: (id: string) => void;
  find: (id: string) => PotluckRef | null;
}

export function usePotlucks(): PotlucksApi {
  const { state, dispatch } = useStore();
  return {
    potlucks: state.potlucks,
    hosted: state.potlucks.filter((p) => p.role === 'host'),
    remember: (ref) => dispatch({ type: 'potlucks/remember', ref }),
    forget: (id) => dispatch({ type: 'potlucks/forget', id }),
    find: (id) => state.potlucks.find((p) => p.id === id) ?? null,
  };
}

// ---------------------------------------------------------------- first run

export interface OnboardingApi {
  /** False until the welcome screens have been seen (or skipped with "I've been here before"). */
  onboarded: boolean;
  setOnboarded: (value: boolean) => void;
}

export function useOnboarding(): OnboardingApi {
  const { state, dispatch } = useStore();
  return { onboarded: state.onboarded, setOnboarded: (value) => dispatch({ type: 'onboarded/set', value }) };
}

/**
 * Wipe everything stored on this device: prefs, fridge, log, potluck list, and (on the mock)
 * the demo backend's own records. The welcome screens come back on the next start.
 */
export function useResetAll(): () => Promise<void> {
  const { dispatch } = useStore();
  return async () => {
    try {
      await api.devReset?.();
    } catch {
      // The mock's records are only a demo; carry on with the rest.
    }
    await storage.removeItem(STORE_KEY);
    dispatch({ type: 'reset' });
  };
}
