import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { canCross, createState, findHook, GRAB_RANGE, nextHook, step, swingStep } from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 6) => createState({ rng: createRng(seed) });
const hold = () => makeFrame({ held: { a: true } });

describe('tether', () => {
  it('keeps the rope the same length while swinging', () => {
    const hook = { x: 100, y: 40 };
    const p = { x: 40, y: 40, vx: 0, vy: 0 };
    for (let i = 0; i < 600; i++) {
      swingStep(p, hook, 60, DT);
      expect(Math.hypot(p.x - hook.x, p.y - hook.y)).toBeCloseTo(60, 6);
    }
  });

  it('grabs the nearest hook ahead, never one behind', () => {
    const p = { x: 100, y: 100 };
    const hooks = [{ x: 60, y: 90 }, { x: 150, y: 60 }, { x: 130, y: 70 }];
    expect(findHook(hooks, p)).toBe(hooks[2]);
    expect(findHook([{ x: 100 + GRAB_RANGE + 5, y: 100 }], p)).toBeNull();
    expect(findHook([{ x: 60, y: 100 }], p)).toBeNull();
  });

  it('hangs on the first hook until the first press, then lets go on release', () => {
    const s = fresh();
    for (let i = 0; i < 60; i++) step(s, makeFrame(), DT);
    expect(s.hook).not.toBeNull();
    step(s, makeFrame({ pressed: { a: true }, held: { a: true } }), DT);
    for (let i = 0; i < 10; i++) step(s, hold(), DT);
    expect(s.hook).not.toBeNull();
    step(s, makeFrame(), DT);
    expect(s.hook).toBeNull();
  });

  it('ends on the spikes and reports the distance', () => {
    const s = fresh();
    s.grace = false;
    s.hook = null;
    let over;
    for (let i = 0; i < 300 && !over; i++) over = step(s, makeFrame(), DT).find((e) => e.type === 'over');
    expect(over).toBeTruthy();
    expect(over.score).toBe(s.metres);
  });

  it('every gap between hooks can be crossed, even far along', () => {
    const rng = createRng(17);
    let a = { x: 80, y: 40 };
    for (let i = 0; i < 300; i++) {
      const metres = i * 10; // up to 3000 m: past the point gaps stop growing
      const b = nextHook(rng, a, metres);
      expect(canCross(a, b)).toBe(true);
      a = b;
    }
  });
});
