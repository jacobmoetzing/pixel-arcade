import { clamp, overlaps } from '../../engine/math.js';
import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 240;
export const H = 240;
export const WALL = 6;
export const SIZE = 6; // player and ghost squares
export const ORB = 6;
export const SPEED = 90;
export const FADE_IN = 1; // seconds a new ghost is harmless
export const FADE_OUT = 1;
export const MAX_GHOSTS = 12;
export const MIN_ORB_DIST = 50;
const MAX_PATH = 60 * 60; // one minute of recording
const CROWD = 8;
const CROWD_TIME = 5;

export function createState({ rng }) {
  const s = {
    rng,
    player: { x: W / 2 - SIZE / 2, y: H / 2 - SIZE / 2 },
    path: [],
    ghosts: [],
    orb: null,
    score: 0,
    crowd: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    flash: 0,
  };
  s.orb = placeOrb(s);
  return s;
}

export const ghostPos = (g) => g.path[g.i];
export const isSolid = (g) => g.age >= FADE_IN && !g.fading;
const box = (p, size = SIZE, inset = 0) => ({ x: p.x + inset, y: p.y + inset, w: size - inset * 2, h: size - inset * 2 });

/**
 * A spot for the next orb: away from the player and from where every ghost
 * is now, and if possible off every ghost's path too.
 */
export function placeOrb(s) {
  const lo = WALL + 2;
  const hi = W - WALL - ORB - 2;
  const near = (x, y, p, d) => Math.abs(p.x - x) < d && Math.abs(p.y - y) < d;
  const okNow = (x, y) =>
    Math.hypot(x - s.player.x, y - s.player.y) >= MIN_ORB_DIST && !s.ghosts.some((g) => near(x, y, ghostPos(g), 14));
  const offPaths = (x, y) => s.ghosts.every((g) => g.path.every((p, i) => i % 3 !== 0 || !near(x, y, p, 9)));
  let fallback = null;
  for (let tries = 0; tries < 80; tries++) {
    const x = s.rng.range(lo, hi);
    const y = s.rng.range(lo, hi);
    if (!okNow(x, y)) continue;
    if (offPaths(x, y)) return { x, y };
    fallback ??= { x, y };
  }
  if (fallback) return fallback;
  // Crowded: the farthest corner from the player.
  const corners = [{ x: lo, y: lo }, { x: hi, y: lo }, { x: lo, y: hi }, { x: hi, y: hi }];
  return corners.reduce((a, b) => (Math.hypot(b.x - s.player.x, b.y - s.player.y) > Math.hypot(a.x - s.player.x, a.y - s.player.y) ? b : a));
}

function collect(s, ev) {
  s.score += 1;
  burst(s.particles, s.rng, s.orb.x + ORB / 2, s.orb.y + ORB / 2, { n: 12, speed: 60, life: 0.5, colors: [P.yellow, P.white] });
  ev.push({ type: 'sfx', name: 'coin' });
  // The path since the last orb becomes a ghost that replays it on a loop.
  if (s.path.length) s.ghosts.push({ path: s.path, i: 0, age: 0, fading: 0 });
  s.path = [];
  const alive = s.ghosts.filter((g) => !g.fading);
  if (alive.length > MAX_GHOSTS) alive[0].fading = FADE_OUT;
  if (s.score >= 15) ev.push({ type: 'trophy', id: 'echo-15' });
  s.flash = 0.1;
  s.orb = placeOrb(s);
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  s.flash = Math.max(0, s.flash - dt);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  // Move in 8 directions at a constant speed.
  const dx = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
  const dy = (input.held.down ? 1 : 0) - (input.held.up ? 1 : 0);
  const len = Math.hypot(dx, dy) || 1;
  const p = s.player;
  p.x = clamp(p.x + (dx / len) * SPEED * dt, WALL, W - WALL - SIZE);
  p.y = clamp(p.y + (dy / len) * SPEED * dt, WALL, H - WALL - SIZE);
  s.path.push({ x: p.x, y: p.y });
  if (s.path.length > MAX_PATH) s.path.shift();

  // Ghosts replay their recording one step per step.
  for (const g of s.ghosts) {
    g.i = (g.i + 1) % g.path.length;
    g.age += dt;
    if (g.fading) g.fading = Math.max(0, g.fading - dt) || -1;
  }
  s.ghosts = s.ghosts.filter((g) => g.fading !== -1);

  const me = box(p, SIZE, 1);
  if (s.ghosts.some((g) => isSolid(g) && overlaps(me, box(ghostPos(g), SIZE, 1)))) {
    s.over = true;
    s.shake = 4;
    burst(s.particles, s.rng, p.x + 3, p.y + 3, { n: 24, speed: 80, life: 0.7, colors: [P.teal, P.white, P.red] });
    ev.push({ type: 'sfx', name: 'lose' });
    ev.push({ type: 'over', score: s.score, note: `Caught by your own echo with ${s.ghosts.length} ghosts around` });
    return ev;
  }

  if (overlaps(box(p), { x: s.orb.x, y: s.orb.y, w: ORB, h: ORB })) collect(s, ev);

  const solid = s.ghosts.filter(isSolid).length;
  s.crowd = solid >= CROWD ? s.crowd + dt : 0;
  if (s.crowd >= CROWD_TIME) ev.push({ type: 'trophy', id: 'echo-8' });
  return ev;
}

export function hud(s) {
  return [
    { label: 'Orbs', value: s.score },
    { label: 'Ghosts', value: s.ghosts.filter((g) => !g.fading).length },
  ];
}
