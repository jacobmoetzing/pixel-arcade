import { clamp, overlaps } from '../../engine/math.js';
import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 180;
export const H = 320;
export const GROUND_Y = 296;
export const PLANE_X = 46;
export const PLANE_W = 16;
export const PLANE_H = 8;
export const GRAVITY = 500;
export const CLIMB = 150;
export const MAX_FALL = 260;
export const START_SPEED = 60;
export const MAX_SPEED = 110;
export const SPACING = 140;
export const OBSTACLE_W = 22;
export const START_GAP = 80;
export const MIN_GAP = 60;
export const MAX_SHIFT = 70;
export const EDGE = 34;
export const WIND_FROM = 15;
const WIND_WARN = 0.8;
const WIND_TIME = 0.7;
export const WIND_FORCE = 150;
const FUEL_CHANCE = 0.25;

export const speedFor = (score) => Math.min(MAX_SPEED, START_SPEED + score * 2);
export const gapFor = (score) => Math.max(MIN_GAP, START_GAP - score);

/** The plane's hitbox is a little smaller than its picture. */
export const hitbox = (p) => ({ x: PLANE_X + 3, y: p.y + 2, w: PLANE_W - 6, h: PLANE_H - 3 });

export function createState({ rng }) {
  return {
    rng,
    plane: { y: H / 2 - 30, vy: 0 },
    started: false,
    obstacles: [],
    nextGapY: H / 2 - 20,
    spawnX: W + 40,
    scroll: 0,
    score: 0,
    gaps: 0,
    wind: { timer: 4, warn: 0, active: 0, dir: 0 },
    over: false,
    particles: [],
    streaks: [],
    shake: 0,
    time: 0,
  };
}

/** Next gap centre: never further than MAX_SHIFT from the previous one. */
export function nextGap(rng, prevY, gap) {
  const lo = Math.max(EDGE + gap / 2, prevY - MAX_SHIFT);
  const hi = Math.min(GROUND_Y - EDGE - gap / 2, prevY + MAX_SHIFT);
  return rng.range(lo, hi);
}

function spawnObstacle(s, x) {
  const gap = gapFor(s.gaps);
  const gapY = nextGap(s.rng, s.nextGapY, gap);
  s.nextGapY = gapY;
  s.obstacles.push({
    x,
    gapY,
    gap,
    passed: false,
    fuel: s.gaps > 0 && s.rng.chance(FUEL_CHANCE) ? { taken: false } : null,
    style: s.rng.int(0, 2),
  });
  s.gaps += 1;
}

export function obstacleRects(o) {
  return [
    { x: o.x, y: -1000, w: OBSTACLE_W, h: 1000 + o.gapY - o.gap / 2 },
    { x: o.x, y: o.gapY + o.gap / 2, w: OBSTACLE_W, h: GROUND_Y - (o.gapY + o.gap / 2) },
  ];
}

export const fuelRect = (o) => ({ x: o.x + OBSTACLE_W / 2 - 3, y: o.gapY - 4, w: 6, h: 8 });

function crash(s, ev) {
  s.over = true;
  s.shake = 5;
  burst(s.particles, s.rng, PLANE_X + 8, s.plane.y + 4, { n: 24, speed: 90, life: 0.8, colors: [P.red, P.orange, P.yellow, P.white], gravity: 200 });
  ev.push({ type: 'sfx', name: 'boom' });
  const medal = s.score >= 50 ? 'Gold medal' : s.score >= 25 ? 'Silver medal' : s.score >= 10 ? 'Bronze medal' : 'No medal yet: 10 for bronze';
  ev.push({ type: 'over', score: s.score, note: medal });
}

export function flap(s, ev) {
  s.plane.vy = -CLIMB;
  burst(s.particles, s.rng, PLANE_X - 1, s.plane.y + 4, { n: 4, speed: 20, life: 0.5, colors: [P.white, P.mist] });
  ev.push({ type: 'sfx', name: 'flap' });
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  updateParticles(s.particles, dt);
  const tap = input.pressed.a || input.pressed.up || input.pointer.pressed;

  if (s.over) {
    // The plane falls to the ground.
    if (s.plane.y < GROUND_Y - PLANE_H) {
      s.plane.vy = Math.min(MAX_FALL, s.plane.vy + GRAVITY * dt);
      s.plane.y = Math.min(GROUND_Y - PLANE_H, s.plane.y + s.plane.vy * dt);
    }
    return ev;
  }

  const speed = s.started ? speedFor(s.score) : START_SPEED * 0.5;
  s.scroll += speed * dt;

  if (!s.started) {
    s.plane.y = H / 2 - 30 + Math.sin(s.time * 4) * 4;
    if (tap) {
      s.started = true;
      flap(s, ev);
    }
    return ev;
  }

  if (tap) flap(s, ev);

  // Wind gusts from score 15, with streaks as a warning first.
  const w = s.wind;
  let windForce = 0;
  if (s.score >= WIND_FROM) {
    if (w.active > 0) {
      w.active -= dt;
      windForce = w.dir * WIND_FORCE;
    } else if (w.warn > 0) {
      w.warn -= dt;
      if (w.warn <= 0) w.active = WIND_TIME;
    } else {
      w.timer -= dt;
      if (w.timer <= 0) {
        w.dir = s.rng.chance(0.5) ? -1 : 1;
        w.warn = WIND_WARN;
        w.timer = s.rng.range(3, 6);
        ev.push({ type: 'sfx', name: 'wall' });
      }
    }
  }
  if (w.warn > 0 || w.active > 0) {
    if (s.rng.chance(0.5)) s.streaks.push({ x: W + 2, y: s.rng.range(10, GROUND_Y - 10), len: s.rng.int(6, 14), dir: w.dir });
  }
  for (const st of s.streaks) st.x -= (speed + 140) * dt;
  s.streaks = s.streaks.filter((st) => st.x > -20);

  const p = s.plane;
  p.vy = clamp(p.vy + (GRAVITY + windForce) * dt, -CLIMB * 1.4, MAX_FALL);
  p.y += p.vy * dt;
  if (p.y < -12) {
    p.y = -12;
    p.vy = Math.max(0, p.vy);
  }

  // Obstacles.
  for (const o of s.obstacles) o.x -= speed * dt;
  s.obstacles = s.obstacles.filter((o) => o.x > -OBSTACLE_W - 4);
  const last = s.obstacles[s.obstacles.length - 1];
  if (!last) spawnObstacle(s, W + 30);
  else if (last.x <= W + 30 - SPACING) spawnObstacle(s, last.x + SPACING);

  const box = hitbox(p);
  for (const o of s.obstacles) {
    if (obstacleRects(o).some((r) => overlaps(box, r))) {
      crash(s, ev);
      return ev;
    }
    if (o.fuel && !o.fuel.taken && overlaps(box, fuelRect(o))) {
      o.fuel.taken = true;
      s.score += 5;
      burst(s.particles, s.rng, o.x + OBSTACLE_W / 2, o.gapY, { n: 10, speed: 50, life: 0.4, colors: [P.yellow, P.orange] });
      ev.push({ type: 'sfx', name: 'coin' });
    }
    if (!o.passed && o.x + OBSTACLE_W < PLANE_X + 3) {
      o.passed = true;
      s.score += 1;
      ev.push({ type: 'sfx', name: 'blip' });
    }
  }
  if (s.score >= 25) ev.push({ type: 'trophy', id: 'sky-25' });
  if (s.score >= 50) ev.push({ type: 'trophy', id: 'sky-50' });

  if (p.y + PLANE_H >= GROUND_Y) {
    p.y = GROUND_Y - PLANE_H;
    crash(s, ev);
  }
  return ev;
}

export function hud(s) {
  return [{ label: 'Score', value: s.score }];
}
