import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { canReach, createState, LOST_AFTER, nextPlanet, orbitPose, release, SPEED, step } from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 4) => createState({ rng: createRng(seed) });

describe('orbit', () => {
  it('flies off along the direction it was moving when released', () => {
    const s = fresh();
    s.ship.angle = 0; // to the right of the planet
    s.ship.spin = 1;
    const before = orbitPose(s.current, 0, s.ship.radius, 1);
    release(s, []);
    expect(s.ship.mode).toBe('fly');
    // At angle 0 with positive spin the ship is moving straight down.
    expect(s.ship.vx).toBeCloseTo(0);
    expect(s.ship.vy).toBeCloseTo(SPEED);
    expect(s.ship.x).toBeCloseTo(before.x);
    step(s, makeFrame(), DT);
    expect(s.ship.y).toBeCloseTo(before.y + SPEED * DT);
  });

  it('is captured on entering another planet’s ring, with a bonus for a close pass', () => {
    const s = fresh();
    const target = s.next;
    // Aim straight at the planet's centre from just outside its ring.
    s.ship = { ...s.ship, mode: 'fly', fly: 0, x: target.x - target.ring - 1, y: target.y, vx: SPEED, vy: 0 };
    target.drift = null;
    let ev = [];
    for (let i = 0; i < 10 && s.current !== target; i++) ev = ev.concat(step(s, makeFrame(), DT));
    expect(s.current).toBe(target);
    expect(s.score).toBe(2);
    expect(s.close).toBe(1);
    expect(s.ship.mode).toBe('orbit');
    expect(ev).toContainEqual({ type: 'sfx', name: 'coin' });
  });

  it('a wide pass inside the ring is a normal capture', () => {
    const s = fresh();
    const target = s.next;
    target.drift = null;
    s.ship = { ...s.ship, mode: 'fly', fly: 0, x: target.x - target.ring - 1, y: target.y + target.ring * 0.9, vx: SPEED, vy: 0 };
    for (let i = 0; i < 60 && s.current !== target; i++) step(s, makeFrame(), DT);
    expect(s.current).toBe(target);
    expect(s.score).toBe(1);
  });

  it(`is lost after ${LOST_AFTER} s without a capture`, () => {
    const s = fresh();
    s.ship = { ...s.ship, mode: 'fly', fly: 0, x: s.cam.x + 160, y: s.cam.y + 2, vx: 0, vy: 0 };
    let over;
    for (let i = 0; i < (LOST_AFTER + 0.2) / DT && !over; i++) over = step(s, makeFrame(), DT).find((e) => e.type === 'over');
    expect(over).toBeTruthy();
  });

  it('every new planet can be reached from some release point', () => {
    const rng = createRng(21);
    let from = createState({ rng }).current;
    for (let captures = 0; captures < 80; captures++) {
      const to = nextPlanet(rng, from, captures);
      // The player cannot pick which way they circle, so both directions must work.
      expect(canReach(from, to, 1)).toBe(true);
      expect(canReach(from, to, -1)).toBe(true);
      from = { ...to, drift: null };
    }
  });
});
