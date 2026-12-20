import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { createState, FADE_IN, ghostPos, MAX_GHOSTS, MIN_ORB_DIST, placeOrb, SPEED, step } from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 7) => createState({ rng: createRng(seed) });
const go = (dir) => makeFrame({ held: { [dir]: true } });

describe('echo', () => {
  it('moves at the same speed diagonally as straight', () => {
    const s = fresh();
    const { x, y } = s.player;
    step(s, makeFrame({ held: { right: true, down: true } }), DT);
    expect(Math.hypot(s.player.x - x, s.player.y - y)).toBeCloseTo(SPEED * DT);
  });

  it('a ghost replays the recorded path exactly, on a loop', () => {
    const s = fresh();
    s.orb = { x: -100, y: -100 }; // out of reach while recording
    const moves = ['right', 'right', 'down', 'down', 'down', 'left', 'up', 'right'];
    const recorded = [];
    for (const m of moves) {
      step(s, go(m), DT);
      recorded.push({ ...s.player });
    }
    // Put the orb under the player to end the recording.
    s.orb = { x: s.player.x, y: s.player.y };
    step(s, makeFrame(), DT);
    recorded.push({ ...s.player });
    expect(s.ghosts).toHaveLength(1);
    const g = s.ghosts[0];
    expect(g.path).toEqual(recorded);
    s.orb = { x: -100, y: -100 };
    s.player = { x: 200, y: 20 };
    const seen = [];
    for (let i = 0; i < recorded.length * 2; i++) {
      step(s, makeFrame(), DT);
      seen.push({ ...ghostPos(g) });
    }
    const expected = [...recorded.slice(1), recorded[0]];
    expect(seen).toEqual([...expected, ...expected]);
  });

  it('a new ghost is harmless while it fades in, then deadly', () => {
    const s = fresh();
    s.orb = { x: -100, y: -100 };
    s.ghosts = [{ path: [{ ...s.player }], i: 0, age: 0, fading: 0 }];
    for (let t = 0; t < FADE_IN * 0.9; t += DT) step(s, makeFrame(), DT);
    expect(s.over).toBe(false);
    for (let t = 0; t < FADE_IN * 0.2; t += DT) step(s, makeFrame(), DT);
    expect(s.over).toBe(true);
  });

  it(`keeps at most ${MAX_GHOSTS} ghosts; the oldest fades away`, () => {
    const s = fresh();
    for (let n = 0; n < MAX_GHOSTS + 3; n++) {
      s.orb = { x: s.player.x, y: s.player.y };
      s.ghosts.forEach((g) => (g.path = [{ x: 220, y: 220 }]));
      step(s, makeFrame(), DT);
    }
    s.ghosts.forEach((g) => (g.path = [{ x: 220, y: 220 }]));
    for (let t = 0; t < 1.5; t += DT) step(s, makeFrame(), DT);
    expect(s.over).toBe(false);
    expect(s.ghosts.length).toBe(MAX_GHOSTS);
  });

  it('never puts an orb near the player or on a ghost', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = fresh(seed);
      s.player = { x: s.rng.range(10, 220), y: s.rng.range(10, 220) };
      s.ghosts = Array.from({ length: 10 }, () => ({ path: [{ x: s.rng.range(10, 220), y: s.rng.range(10, 220) }], i: 0, age: 2, fading: 0 }));
      const orb = placeOrb(s);
      expect(Math.hypot(orb.x - s.player.x, orb.y - s.player.y)).toBeGreaterThanOrEqual(MIN_ORB_DIST);
      for (const g of s.ghosts) {
        const p = ghostPos(g);
        expect(Math.abs(p.x - orb.x) >= 14 || Math.abs(p.y - orb.y) >= 14).toBe(true);
      }
    }
  });
});
