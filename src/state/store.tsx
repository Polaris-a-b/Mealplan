/**
 * App state: one React context + reducer, saved to device storage after every change.
 * Screens use the typed hooks in hooks.ts and never touch the reducer directly.
 */
import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';

import {
  daysAgo,
  dayKey,
  FREE_DAILY_PICKS,
  isMock,
  storage,
  type DayKey,
  type Dish,
  type LogEntry,
  type Meal,
  type Mood,
  type PotluckRef,
  type Prefs,
  type Usage,
} from '@/data';

// ---------------------------------------------------------------- shape

/** The dish on the table right now, with what was asked for so "something else" can re-ask. */
export interface CurrentPick {
  dish: Dish;
  meal: Meal;
  moods: Mood[];
  /** Every dish name offered this round (the pick and its alternates, across re-picks). */
  offered: string[];
  day: DayKey;
}

export interface AppState {
  prefs: Prefs;
  /** Lower-case ingredient names, in the order added. */
  fridge: string[];
  /** Newest first. */
  log: LogEntry[];
  /** Last usage the backend reported. Read it through useUsage(), which handles the daily reset. */
  usage: Usage;
  current: CurrentPick | null;
  /** Potlucks this device set up or joined, newest first. */
  potlucks: PotluckRef[];
  /** False until the person has been through the welcome screens (or said they know the app). */
  onboarded: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  name: '',
  diets: [],
  avoid: '',
  budget: 2,
  minutes: 30,
  autopilot: { on: false, lunchAt: '11:30', dinnerAt: '17:30' },
  place: null,
  area: '',
};

const freshUsage = (): Usage => ({ plan: 'free', day: dayKey(), picksToday: 0, cap: FREE_DAILY_PICKS });

const emptyState = (): AppState => ({ prefs: DEFAULT_PREFS, fridge: [], log: [], usage: freshUsage(), current: null, potlucks: [], onboarded: false });

/** First run on the mock: a fridge and a few logged meals so every screen has something to show. */
function demoState(): AppState {
  const entry = (n: number, meal: Meal, dish: string, how: LogEntry['how'], place: string | null, cost: number, saved: number): LogEntry => ({
    id: `demo-${n}-${meal}`,
    day: daysAgo(n),
    meal,
    dish,
    how,
    place,
    cost,
    saved,
    at: new Date(Date.now() - n * 86_400_000).toISOString(),
  });
  return {
    ...emptyState(),
    fridge: ['eggs', 'rice', 'spinach', 'chicken', 'green onions', 'lime'],
    log: [
      entry(0, 'lunch', 'Classic Cheeseburger', 'ate-out', 'Liberty Bar & Grill', 21, 0),
      entry(1, 'dinner', 'Pesto Pasta', 'cooked', null, 4.5, 16.5),
      entry(1, 'lunch', 'Falafel Wrap', 'ate-out', 'Sumac Kitchen', 15, 0),
      entry(2, 'dinner', 'Chana Masala', 'cooked', null, 3, 15),
    ],
  };
}

export const initialState = (): AppState => (isMock ? demoState() : emptyState());

// ---------------------------------------------------------------- reducer

export type Action =
  | { type: 'hydrate'; state: AppState }
  | { type: 'prefs/patch'; patch: Partial<Prefs> }
  | { type: 'fridge/add'; item: string }
  | { type: 'fridge/remove'; item: string }
  | { type: 'fridge/set'; items: string[] }
  | { type: 'log/add'; entry: LogEntry }
  | { type: 'log/remove'; id: string }
  | { type: 'usage/set'; usage: Usage }
  | { type: 'current/set'; pick: CurrentPick | null; usage?: Usage }
  | { type: 'potlucks/remember'; ref: PotluckRef }
  | { type: 'potlucks/forget'; id: string }
  | { type: 'onboarded/set'; value: boolean }
  | { type: 'reset' };

/** Keep the log to a sensible size: the Week tab only needs recent history. */
const LOG_LIMIT = 120;

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'prefs/patch':
      return { ...state, prefs: { ...state.prefs, ...action.patch } };
    case 'fridge/add':
      return state.fridge.includes(action.item) ? state : { ...state, fridge: [...state.fridge, action.item] };
    case 'fridge/remove':
      return { ...state, fridge: state.fridge.filter((x) => x !== action.item) };
    case 'fridge/set':
      return { ...state, fridge: action.items };
    case 'log/add':
      return { ...state, log: [action.entry, ...state.log].slice(0, LOG_LIMIT) };
    case 'log/remove':
      return { ...state, log: state.log.filter((e) => e.id !== action.id) };
    case 'usage/set':
      return { ...state, usage: action.usage };
    case 'current/set':
      return { ...state, current: action.pick, usage: action.usage ?? state.usage };
    case 'potlucks/remember':
      return { ...state, potlucks: [action.ref, ...state.potlucks.filter((p) => p.id !== action.ref.id)] };
    case 'potlucks/forget':
      return { ...state, potlucks: state.potlucks.filter((p) => p.id !== action.id) };
    case 'onboarded/set':
      return { ...state, onboarded: action.value };
    case 'reset':
      return emptyState();
  }
}

// ---------------------------------------------------------------- persistence

export const STORE_KEY = 'mk.store.v1';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Merge whatever was saved over the defaults, so a missing or older field never crashes a screen. */
function revive(raw: string | null): AppState | null {
  if (!raw) return null;
  try {
    const saved: unknown = JSON.parse(raw);
    if (!isObject(saved)) return null;
    const base = emptyState();
    const s = saved as Partial<AppState>;
    return {
      prefs: { ...base.prefs, ...(isObject(s.prefs) ? s.prefs : null), autopilot: { ...base.prefs.autopilot, ...(isObject(s.prefs) && isObject(s.prefs.autopilot) ? s.prefs.autopilot : null) } },
      fridge: Array.isArray(s.fridge) ? s.fridge.filter((x): x is string => typeof x === 'string') : base.fridge,
      log: Array.isArray(s.log) ? s.log : base.log,
      usage: isObject(s.usage) ? { ...base.usage, ...s.usage } : base.usage,
      // A pick belongs to its day: one left over from yesterday is not on the table any more.
      current: isObject(s.current) && isObject(s.current.dish) && s.current.day === dayKey() ? s.current : null,
      potlucks: Array.isArray(s.potlucks) ? s.potlucks : base.potlucks,
      // Saved by a version without the welcome screens: this person has been here before.
      onboarded: typeof s.onboarded === 'boolean' ? s.onboarded : true,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- provider

interface StoreValue {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** False until saved state has been read. Screens can render defaults before that. */
  hydrated: boolean;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    storage
      .getItem(STORE_KEY)
      .then((raw) => {
        const saved = revive(raw);
        if (alive && saved) dispatch({ type: 'hydrate', state: saved });
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setHydrated(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void storage.setItem(STORE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  return <StoreContext.Provider value={{ state, dispatch, hydrated }}>{children}</StoreContext.Provider>;
}

/** Low-level access. Prefer the hooks in hooks.ts. */
export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}
