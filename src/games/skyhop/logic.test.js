import { makeFrame } from '../../engine/input.js';
import { overlaps } from '../../engine/math.js';
import { createRng } from '../../engine/rng.js';
import { CLIMB, createState, EDGE, gapFor, GRAVITY, GROUND_Y, WIND_FORCE, hitbox, MAX_SHIFT, nextGap, obstacleRects, OBSTACLE_W, PLANE_X, step } from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 2) => createState({ rng: createRng(seed) });
const tap = () => makeFrame({ pressed: { a: true } });

describe('sky hop', () => {
  it('climbs after a tap, then gravity pulls it back down', () => {
    const s = fresh();
    step(s, tap(), DT);
    expect(s.started).toBe(true);
    const y0 = s.plane.y;
    expect(s.plane.vy).toBeLessThan(0);
    for (let i = 0; i < 6; i++) step(s, makeFrame(), DT);
    expect(s.plane.y).toBeLessThan(y0);
    for (let i = 0; i < 40; i++) step(s, makeFrame(), DT);
    expect(s.plane.vy).toBeGreaterThan(0);
    // Peak height after one tap is v²/2g = 22.5 px.
    expect(CLIMB ** 2 / (2 * 500)).toBeCloseTo(22.5);
  });

  it('keeps every gap within reach of the one before, and on screen', () => {
    const rng = createRng(11);
    let y = 140;
    for (let i = 0; i < 2000; i++) {
      const gap = gapFor(i);
      const next = nextGap(rng, y, gap);
      expect(Math.abs(next - y)).toBeLessThanOrEqual(MAX_SHIFT + 1e-9);
      expect(next - gap / 2).toBeGreaterThanOrEqual(EDGE);
      expect(next + gap / 2).toBeLessThanOrEqual(GROUND_Y - EDGE);
      y = next;
    }
  });

  it('an autopilot that aims for each gap flies through 40 of them', () => {
    // Proves the course is passable in practice, not just on paper.
    for (const seed of [1, 2, 3]) {
      const s = fresh(seed);
      step(s, tap(), DT);
      for (let t = 0; t < 60 / DT && !s.over && s.score < 40; t++) {
        const next = s.obstacles.find((o) => o.x + OBSTACLE_W > PLANE_X - 2) ?? { gapY: 150 };
        // Tap so the peak of the climb lands a little above the gap centre.
        const force = s.wind.active > 0 ? s.wind.dir * WIND_FORCE : 0;
        const rise = CLIMB ** 2 / (2 * (GRAVITY + force));
        const press = s.plane.y + 4 > next.gapY - 6 + rise && s.plane.vy > -40;
        step(s, press ? tap() : makeFrame(), DT);
      }
      expect(s.over).toBe(false);
      expect(s.score).toBeGreaterThanOrEqual(40);
    }
  });

  it('hits a tower but squeezes past with a pixel to spare thanks to the smaller hitbox', () => {
    const o = { x: PLANE_X, gapY: 150, gap: 60 };
    const [, bottom] = obstacleRects(o);
    const plane = { y: bottom.y - 8 + 1 }; // picture overlaps the tower by 1 px
    expect(overlaps(hitbox(plane), bottom)).toBe(false);
    const deeper = { y: bottom.y - 2 };
    expect(overlaps(hitbox(deeper), bottom)).toBe(true);
  });

  it('crashes into the ground and reports a medal', () => {
    const s = fresh();
    step(s, tap(), DT);
    s.score = 26;
    let over;
    for (let t = 0; t < 600 && !over; t++) over = step(s, makeFrame(), DT).find((e) => e.type === 'over');
    expect(over.note).toBe('Silver medal');
  });
});
