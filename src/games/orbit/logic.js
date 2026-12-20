import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 320;
export const H = 180;
export const SPEED = 120; // ship speed, px/s
export const RING = 1.8; // gravity ring, as a multiple of the planet radius
export const MIN_RING = 1.45;
export const LOST_AFTER = 3; // seconds without a capture
export const CLOSE_MARGIN = 5; // px over the surface that counts as a close pass
export const DRIFT_FROM = 10;
const COLORS = [P.blue, P.orange, P.pink, P.lime, P.teal, P.yellow, P.red, P.mist];
const VIEW_MARGIN = 6;

export const ringFactor = (captures) => Math.max(MIN_RING, RING - captures * 0.012);
export const orbitRadius = (pl) => pl.r + (pl.ring - pl.r) * 0.55;

function makePlanet(rng, x, y, captures) {
  const r = Math.max(6, rng.range(9, 15) - captures * 0.05);
  return { x, y, bx: x, by: y, r, ring: r * ringFactor(captures), color: rng.pick(COLORS), drift: null, id: rng.next() };
}

/** Place the next planet ahead of `from`, so both fit on screen together. */
export function nextPlanet(rng, from, captures) {
  const p = makePlanet(rng, 0, 0, captures);
  const dist = rng.range(100, 140) + Math.min(captures, 20);
  let dy = rng.range(-80, 80);
  if (Math.abs(dy) > dist * 0.8) dy = Math.sign(dy) * dist * 0.8;
  const dx = Math.sqrt(dist * dist - dy * dy);
  p.x = p.bx = from.x + dx;
  p.y = p.by = from.y + dy;
  if (captures >= DRIFT_FROM) {
    p.drift = { ax: rng.range(4, 14), ay: rng.range(6, 18), w: rng.range(0.5, 1), phase: rng.range(0, Math.PI * 2) };
  }
  return p;
}

export function cameraTarget(a, b) {
  return { x: (a.x + b.x) / 2 - W / 2, y: (a.y + b.y) / 2 - H / 2 };
}

export function createState({ rng }) {
  const home = makePlanet(rng, 70, H / 2, 0);
  home.r = 13;
  home.ring = home.r * RING;
  const next = nextPlanet(rng, home, 0);
  const cam = cameraTarget(home, next);
  return {
    rng,
    planets: [home, next],
    current: home,
    next,
    ship: { mode: 'orbit', angle: Math.PI / 2, radius: orbitRadius(home), target: orbitRadius(home), spin: -1, x: 0, y: 0, vx: 0, vy: 0, fly: 0 },
    cam: { ...cam },
    captures: 0,
    close: 0,
    score: 0,
    over: false,
    particles: [],
    trail: [],
    shake: 0,
    time: 0,
    popup: null,
  };
}

/** Ship position and velocity while circling a planet. */
export function orbitPose(pl, angle, radius, spin) {
  return {
    x: pl.x + Math.cos(angle) * radius,
    y: pl.y + Math.sin(angle) * radius,
    vx: -Math.sin(angle) * SPEED * spin,
    vy: Math.cos(angle) * SPEED * spin,
  };
}

/** Distance from a planet's centre to the straight line the ship flies along. */
export function missDistance(ship, pl) {
  const len = Math.hypot(ship.vx, ship.vy) || 1;
  return Math.abs((pl.x - ship.x) * ship.vy - (pl.y - ship.y) * ship.vx) / len;
}

export function release(s, ev) {
  const sh = s.ship;
  if (sh.mode !== 'orbit') return;
  Object.assign(sh, orbitPose(s.current, sh.angle, sh.radius, sh.spin));
  sh.mode = 'fly';
  sh.fly = 0;
  ev.push({ type: 'sfx', name: 'jump' });
}

function capture(s, pl, ev) {
  const sh = s.ship;
  const dx = sh.x - pl.x;
  const dy = sh.y - pl.y;
  const close = missDistance(sh, pl) <= pl.r + CLOSE_MARGIN;
  sh.mode = 'orbit';
  sh.spin = dx * sh.vy - dy * sh.vx >= 0 ? 1 : -1;
  sh.angle = Math.atan2(dy, dx);
  sh.radius = Math.hypot(dx, dy);
  sh.target = orbitRadius(pl);
  // Stop drifting once you're on it.
  pl.drift = null;
  pl.bx = pl.x;
  pl.by = pl.y;
  s.current = pl;
  s.captures += 1;
  s.score += close ? 2 : 1;
  if (close) s.close += 1;
  s.popup = { text: close ? 'CLOSE! +2' : '+1', x: pl.x, y: pl.y - pl.ring - 6, t: 0.9 };
  burst(s.particles, s.rng, sh.x, sh.y, { n: close ? 16 : 8, speed: 50, life: 0.5, colors: [pl.color, P.white] });
  ev.push({ type: 'sfx', name: close ? 'coin' : 'score' });
  if (s.captures >= 20) ev.push({ type: 'trophy', id: 'orbit-20' });
  if (s.close >= 5) ev.push({ type: 'trophy', id: 'orbit-close' });
  s.next = nextPlanet(s.rng, pl, s.captures);
  s.planets = [pl, s.next];
}

function lose(s, ev, note) {
  s.over = true;
  s.shake = 3;
  ev.push({ type: 'sfx', name: 'lose' });
  ev.push({ type: 'over', score: s.score, note });
}

export const inView = (cam, x, y, margin = VIEW_MARGIN) =>
  x > cam.x - margin && x < cam.x + W + margin && y > cam.y - margin && y < cam.y + H + margin;

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  updateParticles(s.particles, dt);
  if (s.popup && (s.popup.t -= dt) <= 0) s.popup = null;

  for (const pl of s.planets) {
    if (pl.drift) {
      const d = pl.drift;
      pl.x = pl.bx + Math.sin(s.time * d.w + d.phase) * d.ax;
      pl.y = pl.by + Math.cos(s.time * d.w * 0.8 + d.phase) * d.ay;
    }
  }
  const target = cameraTarget(s.current, s.next);
  const k = Math.min(1, dt * 2.5);
  s.cam.x += (target.x - s.cam.x) * k;
  s.cam.y += (target.y - s.cam.y) * k;
  if (s.over) return ev;

  const sh = s.ship;
  if (sh.mode === 'orbit') {
    sh.radius += Math.sign(sh.target - sh.radius) * Math.min(Math.abs(sh.target - sh.radius), 40 * dt);
    sh.angle += (sh.spin * SPEED * dt) / sh.radius;
    Object.assign(sh, orbitPose(s.current, sh.angle, sh.radius, sh.spin));
    if (input.pressed.a || input.pressed.up || input.pointer.pressed) release(s, ev);
  } else {
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.fly += dt;
    for (const pl of s.planets) {
      if (pl !== s.current && Math.hypot(sh.x - pl.x, sh.y - pl.y) < pl.ring) {
        capture(s, pl, ev);
        break;
      }
    }
    if (sh.mode === 'fly') {
      if (!inView(s.cam, sh.x, sh.y)) lose(s, ev, 'Drifted off into space');
      else if (sh.fly > LOST_AFTER) lose(s, ev, 'Lost in space');
    }
  }

  s.trail.unshift({ x: sh.x, y: sh.y });
  if (s.trail.length > 14) s.trail.length = 14;
  return ev;
}

/**
 * Whether some release point on `from`'s orbit sends the ship into `to`'s
 * ring within the time limit and without leaving the screen.
 */
export function canReach(from, to, spin, cam = cameraTarget(from, to)) {
  const R = orbitRadius(from);
  for (let deg = 0; deg < 360; deg += 1) {
    const a = (deg * Math.PI) / 180;
    const ship = orbitPose(from, a, R, spin);
    const dt = 1 / 60;
    for (let t = 0; t < LOST_AFTER; t += dt) {
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      if (!inView(cam, ship.x, ship.y)) break;
      if (Math.hypot(ship.x - to.x, ship.y - to.y) < to.ring) return true;
    }
  }
  return false;
}

export function hud(s) {
  return [
    { label: 'Planets', value: s.score },
    { label: 'Close', value: s.close },
  ];
}
