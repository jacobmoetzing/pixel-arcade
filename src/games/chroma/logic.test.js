import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { createState, MAX_SPEED, MIN_REACT, SHIP_Y, step, switchColor } from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 8) => createState({ rng: createRng(seed) });

describe('chroma gate', () => {
  it('passes a gate of the same colour and scores', () => {
    const s = fresh();
    s.gates = [{ y: SHIP_Y - 1, color: s.color, passed: false, changeAt: null }];
    step(s, makeFrame(), DT);
    expect(s.score).toBe(1);
    expect(s.over).toBe(false);
  });

  it('ends on a gate of a different colour', () => {
    const s = fresh();
    s.gates = [{ y: SHIP_Y - 1, color: switchColor(s.color, 1), passed: false, changeAt: null }];
    const ev = step(s, makeFrame(), DT);
    expect(s.over).toBe(true);
    expect(ev.find((e) => e.type === 'over')).toBeTruthy();
  });

  it('switching colour wraps around both ways', () => {
    expect(switchColor(2, 1)).toBe(0);
    expect(switchColor(0, -1)).toBe(2);
    const s = fresh();
    step(s, makeFrame({ pressed: { left: true } }), DT);
    expect(s.color).toBe(2);
    step(s, makeFrame({ pointer: { pressed: true, x: 170, y: 10 } }), DT);
    expect(s.color).toBe(0);
  });

  it(`always leaves at least ${MIN_REACT} s to react, even at top speed`, () => {
    const s = fresh(13);
    s.score = 1000; // top speed from the start
    // An autopilot that always matches the next gate the moment it can.
    for (let t = 0; t < 200 / DT; t++) {
      const next = s.gates.filter((g) => !g.passed).sort((a, b) => b.y - a.y)[0];
      const dir = next && next.color !== s.color ? (switchColor(s.color, 1) === next.color ? 'right' : 'left') : null;
      step(s, makeFrame(dir ? { pressed: { [dir]: true } } : {}), DT);
      // Every gate on screen is far enough from the one below it...
      const ys = s.gates.map((g) => g.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) expect((ys[i] - ys[i - 1]) / MAX_SPEED).toBeGreaterThanOrEqual(MIN_REACT - 1e-9);
      // ...and colour changes happen early enough.
      for (const g of s.gates) if (g.changeAt !== null) expect((SHIP_Y - g.changeAt) / MAX_SPEED).toBeGreaterThanOrEqual(MIN_REACT);
    }
    expect(s.over).toBe(false);
    expect(s.score).toBeGreaterThan(1100);
  });
});
