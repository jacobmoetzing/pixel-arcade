import { createStore, defaults, sanitize, STORAGE_KEY } from './store.js';

const memory = (initial) => {
  const m = new Map(initial ? [[STORAGE_KEY, initial]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};

describe('store', () => {
  it('starts from defaults with damaged data', () => {
    const s = createStore(memory('{not json'));
    expect(s.get().best).toEqual({});
    expect(s.get().settings.volume).toBe(0.6);
  });

  it('keeps working when storage throws on every call', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    const s = createStore(blocked);
    expect(s.recordRun('snake', 40).isNewBest).toBe(true);
    expect(s.get().best.snake).toBe(40);
  });

  it('drops wrongly typed values but keeps the good ones', () => {
    const clean = sanitize({
      version: 1,
      best: { snake: 50, pong: 'lots', orbit: NaN },
      settings: { volume: 7, muted: 'yes', touch: 'sideways', scanlines: true },
      last: 42,
    });
    expect(clean.best).toEqual({ snake: 50 });
    expect(clean.settings.volume).toBe(1);
    expect(clean.settings.muted).toBe(false);
    expect(clean.settings.touch).toBe('auto');
    expect(clean.settings.scanlines).toBe(true);
    expect(clean.last).toBeNull();
  });

  it('ignores data from another version', () => {
    expect(sanitize({ version: 99, best: { snake: 5 } })).toEqual(defaults());
  });

  it('records bests, plays and trophies and survives a reload', () => {
    const storage = memory();
    const s = createStore(storage);
    expect(s.recordRun('snake', 30)).toMatchObject({ isNewBest: true, best: 30 });
    expect(s.recordRun('snake', 10)).toMatchObject({ isNewBest: false, best: 30 });
    s.markPlayed('snake');
    expect(s.unlock('snake-30')).toBe(true);
    expect(s.unlock('snake-30')).toBe(false);

    const reloaded = createStore(storage);
    expect(reloaded.get().best.snake).toBe(30);
    expect(reloaded.get().plays.snake).toBe(1);
    expect(reloaded.get().last).toBe('snake');
    expect(reloaded.get().trophies['snake-30']).toBeGreaterThan(0);
  });

  it('reset clears everything', () => {
    const s = createStore(memory());
    s.recordRun('pong', 3);
    s.reset();
    expect(s.get().best).toEqual({});
  });
});
