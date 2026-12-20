import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 320;
export const H = 180;
export const SPIKE_Y = 166;
export const GRAVITY = 420;
export const GRAB_RANGE = 90;
export const PUMP = 70; // swinging adds a little speed, like kicking your legs
export const MAX_SPEED = 340;
export const RADIUS = 3;
export const PX_PER_METRE = 10;
const MIN_ROPE = 20;
const START_X = 21;

export const gapFor = (metres) => Math.min(50, metres * 0.05);

export function createState({ rng }) {
  const first = { x: 80, y: 40 };
  const L = 70;
  const a = -1;
  const s = {
    rng,
    hooks: [first],
    player: { x: first.x + Math.sin(a) * L, y: first.y + Math.cos(a) * L, vx: 0, vy: 0 },
    hook: first,
    rope: L,
    grace: true, // hanging on the first hook until the first press
    cam: 0,
    maxX: 0,
    metres: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    trail: [],
  };
  s.maxX = s.player.x;
  fillHooks(s);
  return s;
}

/** The hook after `prev`: further away the further you have come. */
export function nextHook(rng, prev, metres) {
  return { x: prev.x + rng.range(70, 95) + gapFor(metres), y: rng.range(22, 80) };
}

function fillHooks(s) {
  let last = s.hooks[s.hooks.length - 1];
  while (last.x < s.cam + W + 120) {
    last = nextHook(s.rng, last, s.metres);
    s.hooks.push(last);
  }
  s.hooks = s.hooks.filter((h) => h.x > s.cam - 120 || h === s.hook);
}

/** Nearest hook ahead of the player within reach, or null. */
export function findHook(hooks, p) {
  let best = null;
  let bestD = GRAB_RANGE;
  for (const h of hooks) {
    if (h.x < p.x - 10) continue;
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d <= bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

/** One physics step while hanging: gravity, a small push along the swing, fixed rope length. */
export function swingStep(p, hook, rope, dt) {
  p.vy += GRAVITY * dt;
  let nx = (p.x - hook.x) / rope;
  let ny = (p.y - hook.y) / rope;
  const tx = -ny;
  const ty = nx;
  const vt = p.vx * tx + p.vy * ty;
  if (Math.abs(vt) > 5) {
    p.vx += Math.sign(vt) * tx * PUMP * dt;
    p.vy += Math.sign(vt) * ty * PUMP * dt;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Pull back onto the circle and drop the velocity along the rope.
  const dx = p.x - hook.x;
  const dy = p.y - hook.y;
  const d = Math.hypot(dx, dy) || 1;
  nx = dx / d;
  ny = dy / d;
  p.x = hook.x + nx * rope;
  p.y = hook.y + ny * rope;
  const vr = p.vx * nx + p.vy * ny;
  p.vx -= vr * nx;
  p.vy -= vr * ny;
  limit(p);
}

export function flyStep(p, dt) {
  p.vy += GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  limit(p);
}

function limit(p) {
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > MAX_SPEED) {
    p.vx *= MAX_SPEED / sp;
    p.vy *= MAX_SPEED / sp;
  }
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  const holding = input.held.a || input.held.up || input.pointer.down;
  if (s.grace && (input.pressed.a || input.pressed.up || input.pointer.pressed)) s.grace = false;

  const p = s.player;
  if (s.hook) {
    if (!holding && !s.grace) {
      s.hook = null;
      ev.push({ type: 'sfx', name: 'jump' });
    }
  } else if (holding) {
    const h = findHook(s.hooks, p);
    if (h) {
      s.hook = h;
      s.rope = Math.max(MIN_ROPE, Math.hypot(p.x - h.x, p.y - h.y));
      ev.push({ type: 'sfx', name: 'hit' });
    }
  }

  if (s.hook) swingStep(p, s.hook, s.rope, dt);
  else flyStep(p, dt);

  s.trail.unshift({ x: p.x, y: p.y });
  if (s.trail.length > 10) s.trail.length = 10;

  s.maxX = Math.max(s.maxX, p.x);
  const metres = Math.max(0, Math.floor((s.maxX - START_X) / PX_PER_METRE));
  if (metres !== s.metres) {
    if (Math.floor(metres / 100) > Math.floor(s.metres / 100)) ev.push({ type: 'sfx', name: 'coin' });
    s.metres = metres;
    if (metres >= 500) ev.push({ type: 'trophy', id: 'tether-500' });
    if (metres >= 1000) ev.push({ type: 'trophy', id: 'tether-1000' });
  }

  s.cam += (p.x - 110 - s.cam) * Math.min(1, dt * 5);
  fillHooks(s);

  if (p.y + RADIUS >= SPIKE_Y) {
    p.y = SPIKE_Y - RADIUS;
    s.over = true;
    s.hook = null;
    s.shake = 4;
    burst(s.particles, s.rng, p.x, p.y, { n: 20, speed: 80, life: 0.7, colors: [P.red, P.white, P.orange], gravity: 200 });
    ev.push({ type: 'sfx', name: 'lose' });
    ev.push({ type: 'over', score: s.metres, note: `${s.metres} m` });
  }
  return ev;
}

/**
 * Whether a player hanging still on `a` can reach grabbing range of `b`:
 * swing up for a few seconds and let go at some moment.
 */
export function canCross(a, b, { rope = 60, angle = -0.8, swing = 5, dt = 1 / 60 } = {}) {
  const p = { x: a.x + Math.sin(angle) * rope, y: a.y + Math.cos(angle) * rope, vx: 0, vy: 0 };
  for (let t = 0; t < swing; t += dt) {
    swingStep(p, a, rope, dt);
    if (p.vx <= 0) continue; // only let go while moving forward
    const f = { ...p };
    for (let u = 0; u < 2; u += dt) {
      flyStep(f, dt);
      if (f.y + RADIUS >= SPIKE_Y) break;
      if (findHook([b], f)) return true;
    }
  }
  return false;
}

export function hud(s) {
  return [{ label: 'Metres', value: s.metres }];
}
