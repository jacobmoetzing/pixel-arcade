import { useSyncExternalStore } from 'react';

// Everything the arcade remembers, kept in one versioned localStorage entry.
export const STORAGE_KEY = 'pixel-arcade:v1';
const VERSION = 1;
const TOUCH_MODES = ['auto', 'on', 'off'];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function defaults() {
  return {
    version: VERSION,
    best: {},
    plays: {},
    time: {},
    trophies: {},
    gameData: {},
    modes: {},
    seenHint: {},
    last: null,
    settings: { volume: 0.6, muted: false, shake: !prefersReducedMotion(), scanlines: false, touch: 'auto' },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const numbers = (v) => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => Number.isFinite(n))) : {});

/** Keep only well-formed values, so damaged or hand-edited data can't break the app. */
export function sanitize(raw) {
  const base = defaults();
  if (!isObj(raw) || raw.version !== VERSION) return base;
  const s = isObj(raw.settings) ? raw.settings : {};
  return {
    version: VERSION,
    best: numbers(raw.best),
    plays: numbers(raw.plays),
    time: numbers(raw.time),
    trophies: numbers(raw.trophies),
    gameData: isObj(raw.gameData) ? raw.gameData : {},
    modes: isObj(raw.modes) ? Object.fromEntries(Object.entries(raw.modes).filter(([, v]) => typeof v === 'string')) : {},
    seenHint: isObj(raw.seenHint) ? Object.fromEntries(Object.entries(raw.seenHint).filter(([, v]) => v === true)) : {},
    last: typeof raw.last === 'string' ? raw.last : null,
    settings: {
      volume: Number.isFinite(s.volume) ? Math.min(1, Math.max(0, s.volume)) : base.settings.volume,
      muted: typeof s.muted === 'boolean' ? s.muted : base.settings.muted,
      shake: typeof s.shake === 'boolean' ? s.shake : base.settings.shake,
      scanlines: typeof s.scanlines === 'boolean' ? s.scanlines : base.settings.scanlines,
      touch: TOUCH_MODES.includes(s.touch) ? s.touch : base.settings.touch,
    },
  };
}

/** localStorage when it works, otherwise memory (private mode, blocked storage). */
export function safeStorage() {
  try {
    const ls = window.localStorage;
    const probe = '__pixel_arcade_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    const mem = new Map();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  }
}

export function createStore(storage = safeStorage()) {
  let state;
  try {
    state = sanitize(JSON.parse(storage.getItem(STORAGE_KEY)));
  } catch {
    state = defaults();
  }
  const listeners = new Set();

  const set = (next) => {
    state = next;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: keep playing with the in-memory copy.
    }
    listeners.forEach((fn) => fn());
  };

  const raiseBest = (id, score) => {
    const prev = state.best[id];
    const isNewBest = Number.isFinite(score) && (prev === undefined || score > prev);
    return { prev, isNewBest, best: isNewBest ? score : prev ?? score };
  };

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    markPlayed(id) {
      set({ ...state, last: id, plays: { ...state.plays, [id]: (state.plays[id] ?? 0) + 1 } });
    },
    /** Record a finished run. Returns { best, isNewBest, prev }. */
    recordRun(id, score) {
      const r = raiseBest(id, score);
      if (r.isNewBest) set({ ...state, best: { ...state.best, [id]: score } });
      return r;
    },
    addTime(id, seconds) {
      if (!(seconds > 0)) return;
      set({ ...state, time: { ...state.time, [id]: (state.time[id] ?? 0) + seconds } });
    },
    /** Returns true the first time a trophy is earned. */
    unlock(trophyId) {
      if (state.trophies[trophyId]) return false;
      set({ ...state, trophies: { ...state.trophies, [trophyId]: Date.now() } });
      return true;
    },
    setGameData(id, data) {
      set({ ...state, gameData: { ...state.gameData, [id]: data } });
    },
    setMode(id, mode) {
      set({ ...state, modes: { ...state.modes, [id]: mode } });
    },
    markHintSeen(id) {
      if (!state.seenHint[id]) set({ ...state, seenHint: { ...state.seenHint, [id]: true } });
    },
    updateSettings(patch) {
      set({ ...state, settings: sanitize({ ...state, settings: { ...state.settings, ...patch } }).settings });
    },
    reset() {
      set(defaults());
    },
  };
}

export const store = createStore();

export function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}
