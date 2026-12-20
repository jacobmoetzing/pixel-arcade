// Runs every registered game for 60 simulated seconds with random (seeded)
// input, checking for crashes, invalid numbers and malformed events.
import { SOUND_NAMES } from '../engine/audio.js';
import { ACTIONS, makeFrame } from '../engine/input.js';
import { createRng } from '../engine/rng.js';
import { trophyById } from '../platform/achievements.js';
import { GAMES } from './registry.js';

const DT = 1 / 60;
const SECONDS = 60;

function mockContext(w, h) {
  return {
    fillStyle: '',
    imageSmoothingEnabled: false,
    rects: 0,
    fillRect(x, y, rw, rh) {
      if (![x, y, rw, rh].every(Number.isFinite)) throw new Error(`fillRect(${x}, ${y}, ${rw}, ${rh})`);
      if (rw < 0 || rh < 0) throw new Error(`negative size ${rw}x${rh}`);
      this.rects++;
    },
    setTransform() {},
    translate() {},
    size: { w, h },
  };
}

/** Every number reachable from the state must be finite. */
function findBadNumber(value, path = 'state', seen = new Set()) {
  if (typeof value === 'number') return Number.isFinite(value) ? null : `${path} = ${value}`;
  if (!value || typeof value !== 'object' || seen.has(value)) return null;
  seen.add(value);
  for (const [k, v] of Object.entries(value)) {
    if (k === 'rng' || typeof v === 'function') continue;
    const bad = findBadNumber(v, `${path}.${k}`, seen);
    if (bad) return bad;
  }
  return null;
}

function randomInput(rng, held, w, h, pointer) {
  const pressed = {};
  const released = {};
  for (const a of ACTIONS) {
    if (rng.chance(0.04)) {
      held[a] = !held[a];
      (held[a] ? pressed : released)[a] = true;
    }
  }
  const tap = rng.chance(0.04);
  if (tap) Object.assign(pointer, { x: rng.range(0, w), y: rng.range(0, h), down: true });
  else if (pointer.down && rng.chance(0.1)) pointer.down = false;
  const keyPressed = new Set(rng.chance(0.01) ? [rng.pick(['KeyZ', 'KeyR', 'KeyL'])] : []);
  return makeFrame({
    held: { ...held },
    pressed,
    released,
    keyPressed,
    pointer: { ...pointer, pressed: tap, moved: tap || rng.chance(0.1) },
    pointers: pointer.down ? [{ id: 1, x: pointer.x, y: pointer.y }] : [],
  });
}

const cases = GAMES.flatMap((g) => (g.modes ?? [{ id: undefined }]).map((m) => [g.id, m.id ?? 'default', g, m.id]));

describe('every game', () => {
  it('is registered with a trophy pair and a loader', () => {
    expect(GAMES).toHaveLength(10);
    for (const g of GAMES) {
      expect(Object.values(trophyById).filter((t) => t.game === g.id)).toHaveLength(2);
      expect(typeof g.load).toBe('function');
    }
  });

  it.each(cases)('%s (%s) survives 60 s of random input', async (id, _label, meta, mode) => {
    const game = (await meta.load()).default;
    for (const key of ['width', 'height', 'createState', 'step', 'draw']) expect(game[key]).toBeDefined();
    const ctx = mockContext(game.width, game.height);
    const input = createRng(1234);
    const held = Object.fromEntries(ACTIONS.map((a) => [a, false]));
    const pointer = { x: 0, y: 0, down: false };
    let seed = 1;
    const fresh = () => game.createState({ rng: createRng(seed++), options: { mode, saved: undefined } });
    let state = fresh();
    let runs = 1;

    for (let i = 0; i < SECONDS / DT; i++) {
      const events = game.step(state, randomInput(input, held, game.width, game.height, pointer), DT);
      expect(Array.isArray(events)).toBe(true);
      let over = false;
      for (const e of events) {
        if (e.type === 'sfx') expect(SOUND_NAMES).toContain(e.name);
        else if (e.type === 'trophy') expect(trophyById[e.id]?.game).toBe(id);
        else if (e.type === 'over' || e.type === 'record') {
          expect(Number.isFinite(e.score)).toBe(true);
          over ||= e.type === 'over';
        } else expect(e.type).toBe('save');
      }
      if (i % 30 === 0 || over) {
        game.draw(ctx, state);
        const bad = findBadNumber(state);
        if (bad) throw new Error(`${id}: ${bad} after ${i} steps`);
        for (const item of game.hud?.(state) ?? []) expect(['number', 'string']).toContain(typeof item.value);
      }
      if (over) {
        // Let the end animation play a moment, then start a new run.
        for (let k = 0; k < 30; k++) game.step(state, makeFrame(), DT);
        game.draw(ctx, state);
        state = fresh();
        runs++;
      }
    }
    expect(ctx.rects).toBeGreaterThan(0);
    expect(runs).toBeGreaterThanOrEqual(1);
  });
});
