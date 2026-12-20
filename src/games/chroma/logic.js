import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 180;
export const H = 320;
export const SHIP_Y = 262;
export const START_SPEED = 70;
export const MAX_SPEED = 160;
export const MIN_REACT = 0.5; // seconds: the least warning any gate gives
export const MIN_GAP = MAX_SPEED * MIN_REACT; // px, safe even at top speed
const PAIRS_FROM = 8;
const CHANGING_FROM = 12;

// Each colour also has a shape, so it can be told apart without colour.
export const COLORS = [
  { name: 'red', shape: 'triangle', color: P.red, dark: '#9c2a35' },
  { name: 'blue', shape: 'square', color: P.blue, dark: '#25478f' },
  { name: 'yellow', shape: 'circle', color: P.yellow, dark: '#a98a22' },
];

export const speedFor = (score) => Math.min(MAX_SPEED, START_SPEED + score * 3);
export const switchColor = (c, dir) => (c + dir + COLORS.length) % COLORS.length;

export function createState({ rng }) {
  const s = {
    rng,
    color: 0,
    gates: [],
    score: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    scroll: 0,
    pulse: 0,
    spawned: 0,
  };
  // The first gate starts well above the ship.
  spawnGate(s, -20);
  return s;
}

/**
 * Add the next gate `gap` px above the previous one. From score 8 some come
 * in quick pairs; from 12 some change colour on the way down, always early
 * enough to react.
 */
export function spawnGate(s, y) {
  const color = s.rng.int(0, 2);
  const gate = { y, color, passed: false, changeAt: null, to: null, changed: false };
  if (s.spawned >= CHANGING_FROM && s.rng.chance(0.3)) {
    gate.changeAt = s.rng.range(100, SHIP_Y - MIN_GAP - 10);
    gate.to = switchColor(color, s.rng.chance(0.5) ? 1 : -1);
  }
  s.gates.push(gate);
  s.spawned += 1;
  return gate;
}

export function gapAfter(s) {
  const base = Math.max(110, 160 - s.spawned * 1.5);
  if (s.spawned >= PAIRS_FROM && s.rng.chance(0.25)) return MIN_GAP + 6;
  return s.rng.range(base, base + 40);
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  s.pulse = Math.max(0, s.pulse - dt);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  let dir = 0;
  if (input.pressed.left) dir -= 1;
  if (input.pressed.right) dir += 1;
  if (input.pointer.pressed) dir += input.pointer.x < W / 2 ? -1 : 1;
  if (dir) {
    s.color = switchColor(s.color, Math.sign(dir));
    s.pulse = 0.12;
    ev.push({ type: 'sfx', name: 'select' });
  }

  const v = speedFor(s.score);
  s.scroll += v * dt;
  for (const g of s.gates) {
    g.y += v * dt;
    if (g.changeAt !== null && !g.changed && g.y >= g.changeAt) {
      g.changed = true;
      g.color = g.to;
      ev.push({ type: 'sfx', name: 'rotate' });
    }
    if (!g.passed && g.y >= SHIP_Y) {
      g.passed = true;
      if (g.color === s.color) {
        s.score += 1;
        burst(s.particles, s.rng, W / 2, SHIP_Y, { n: 10, speed: 70, life: 0.4, colors: [COLORS[g.color].color, P.white] });
        ev.push({ type: 'sfx', name: 'blip' });
        if (s.score === 30) ev.push({ type: 'trophy', id: 'chroma-30' });
        if (s.score === 50) ev.push({ type: 'trophy', id: 'chroma-50' });
      } else {
        s.over = true;
        s.shake = 5;
        burst(s.particles, s.rng, W / 2, SHIP_Y, { n: 30, speed: 100, life: 0.8, colors: [COLORS[s.color].color, P.white, COLORS[g.color].color] });
        ev.push({ type: 'sfx', name: 'boom' });
        ev.push({ type: 'over', score: s.score, note: `Hit a ${COLORS[g.color].name} gate as ${COLORS[s.color].name}` });
        return ev;
      }
    }
  }
  s.gates = s.gates.filter((g) => g.y < H + 10);
  const top = s.gates.reduce((m, g) => Math.min(m, g.y), Infinity);
  if (top === Infinity) spawnGate(s, -10);
  else if (top > -10) spawnGate(s, top - gapAfter(s));
  return ev;
}

export function hud(s) {
  return [{ label: 'Gates', value: s.score }];
}
