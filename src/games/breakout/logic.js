import { clamp, overlaps } from '../../engine/math.js';
import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { LAYOUTS } from './levels.js';

export const W = 240;
export const H = 320;
export const BRICK_W = 22;
export const BRICK_H = 8;
export const PITCH_X = 24;
export const PITCH_Y = 10;
export const TOP = 30;
export const PADDLE_W = 32;
export const WIDE_W = 48;
export const PADDLE_H = 6;
export const PADDLE_Y = H - 24;
export const BALL = 4;
export const BASE_SPEED = 150;
export const LOOP_FACTOR = 1.15;
export const LIVES = 3;
export const DROP_CHANCE = 0.12;
export const WIDE_TIME = 15;
export const SLOW_TIME = 10;
const SLOW_FACTOR = 0.65;
const PADDLE_SPEED = 240;
const MAX_ANGLE = Math.PI / 3;
const SUBSTEP = 2; // px: the ball never moves further than this between checks
const CAPSULE_SPEED = 60;
export const ROW_POINTS = [50, 40, 40, 30, 30, 20, 20, 10];
export const ROW_COLORS = [P.red, P.orange, P.yellow, P.lime, P.teal, P.sky, P.blue, P.pink];
export const POWERS = { W: P.sky, M: P.pink, S: P.lime, '+': P.red };

export function buildBricks(layout) {
  const bricks = [];
  layout.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      bricks.push({
        x: 1 + c * PITCH_X,
        y: TOP + r * PITCH_Y,
        w: BRICK_W,
        h: BRICK_H,
        row: r,
        hp: ch === '2' ? 2 : 1,
        solid: ch === '#',
      });
    });
  });
  return bricks;
}

export function createState({ rng }) {
  const s = {
    rng,
    level: 0,
    score: 0,
    lives: LIVES,
    lostThisLayout: false,
    paddle: { x: W / 2 - PADDLE_W / 2, w: PADDLE_W },
    balls: [],
    bricks: [],
    capsules: [],
    wide: 0,
    slow: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    banner: 0,
  };
  startLayout(s);
  return s;
}

export function levelSpeed(level) {
  return BASE_SPEED * LOOP_FACTOR ** Math.floor(level / LAYOUTS.length);
}

function startLayout(s) {
  s.bricks = buildBricks(LAYOUTS[s.level % LAYOUTS.length]);
  s.capsules = [];
  s.lostThisLayout = false;
  s.banner = 1.5;
  resetBall(s);
}

function resetBall(s) {
  s.balls = [{ x: 0, y: PADDLE_Y - BALL, vx: 0, vy: 0, stuck: true }];
  stickBall(s);
}

function stickBall(s) {
  const b = s.balls[0];
  b.x = s.paddle.x + s.paddle.w / 2 - BALL / 2;
  b.y = PADDLE_Y - BALL;
}

export function ballSpeed(s) {
  return levelSpeed(s.level) * (s.slow > 0 ? SLOW_FACTOR : 1);
}

function setSpeed(b, speed) {
  const len = Math.hypot(b.vx, b.vy) || 1;
  b.vx = (b.vx / len) * speed;
  b.vy = (b.vy / len) * speed;
}

function launch(s, ev) {
  const b = s.balls[0];
  if (!b?.stuck) return;
  b.stuck = false;
  const a = s.rng.range(-0.35, 0.35);
  const sp = ballSpeed(s);
  b.vx = Math.sin(a) * sp;
  b.vy = -Math.cos(a) * sp;
  ev.push({ type: 'sfx', name: 'jump' });
}

function hitBrick(s, brick, ev) {
  if (brick.solid) {
    ev.push({ type: 'sfx', name: 'wall' });
    return;
  }
  brick.hp -= 1;
  if (brick.hp > 0) {
    ev.push({ type: 'sfx', name: 'wall' });
    return;
  }
  brick.dead = true;
  s.score += ROW_POINTS[Math.min(brick.row, ROW_POINTS.length - 1)];
  burst(s.particles, s.rng, brick.x + brick.w / 2, brick.y + brick.h / 2, {
    n: 8,
    speed: 50,
    life: 0.4,
    colors: [ROW_COLORS[brick.row % ROW_COLORS.length], P.white],
    gravity: 120,
  });
  ev.push({ type: 'sfx', name: 'hit' });
  if (s.rng.chance(DROP_CHANCE)) {
    const roll = s.rng.next();
    const kind = roll < 0.05 ? '+' : roll < 0.4 ? 'W' : roll < 0.7 ? 'M' : 'S';
    s.capsules.push({ x: brick.x + brick.w / 2 - 5, y: brick.y, w: 10, h: 5, kind });
  }
}

/**
 * Move one ball by (dx, dy) in small substeps, one axis at a time, so it can't
 * tunnel through a brick and it bounces off the side it actually hit.
 */
export function moveBall(s, b, dx, dy, ev) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / SUBSTEP));
  const sx = dx / n;
  const sy = dy / n;
  for (let i = 0; i < n; i++) {
    b.x += sx;
    let hit = collide(s, b);
    if (hit) {
      b.x -= sx;
      b.vx = -b.vx;
      hitBrick(s, hit, ev);
    }
    b.y += sy;
    hit = collide(s, b);
    if (hit) {
      b.y -= sy;
      b.vy = -b.vy;
      hitBrick(s, hit, ev);
    }
    if (hit) {
      // Directions changed: finish the move with the new velocity.
      const rest = n - i - 1;
      if (rest > 0) return moveBall(s, b, (Math.sign(b.vx) * Math.abs(sx)) * rest, (Math.sign(b.vy) * Math.abs(sy)) * rest, ev);
      return;
    }
  }
}

function collide(s, b) {
  const box = { x: b.x, y: b.y, w: BALL, h: BALL };
  for (const brick of s.bricks) if (!brick.dead && overlaps(box, brick)) return brick;
  return null;
}

function paddleBounce(s, b) {
  const p = s.paddle;
  const rel = clamp((b.x + BALL / 2 - (p.x + p.w / 2)) / (p.w / 2 + BALL / 2), -1, 1);
  const angle = rel * MAX_ANGLE;
  const sp = Math.hypot(b.vx, b.vy);
  b.vx = Math.sin(angle) * sp;
  b.vy = -Math.cos(angle) * sp;
  b.y = PADDLE_Y - BALL;
}

function applyPower(s, kind, ev) {
  ev.push({ type: 'sfx', name: 'power' });
  if (kind === 'W') {
    s.wide = WIDE_TIME;
  } else if (kind === 'S') {
    s.slow = SLOW_TIME;
    for (const b of s.balls) if (!b.stuck) setSpeed(b, ballSpeed(s));
  } else if (kind === '+') {
    s.lives += 1;
  } else if (kind === 'M') {
    const src = s.balls.find((b) => !b.stuck) ?? s.balls[0];
    const sp = ballSpeed(s);
    for (const da of [-0.5, 0.5]) {
      const a = Math.atan2(src.vx || 0.01, -(src.vy || -1)) + da;
      s.balls.push({ x: src.x, y: Math.min(src.y, PADDLE_Y - BALL - 2), vx: Math.sin(a) * sp, vy: -Math.abs(Math.cos(a) * sp), stuck: false });
    }
  }
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  s.banner = Math.max(0, s.banner - dt);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  // Timers.
  if (s.wide > 0) s.wide = Math.max(0, s.wide - dt);
  if (s.slow > 0) {
    s.slow = Math.max(0, s.slow - dt);
    if (s.slow === 0) for (const b of s.balls) if (!b.stuck) setSpeed(b, ballSpeed(s));
  }

  // Paddle.
  const p = s.paddle;
  const targetW = s.wide > 0 ? WIDE_W : PADDLE_W;
  if (p.w !== targetW) {
    const centre = p.x + p.w / 2;
    p.w = targetW;
    p.x = centre - p.w / 2;
  }
  const dir = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
  if (dir) p.x += dir * PADDLE_SPEED * dt;
  else if (input.pointer.moved || input.pointer.down) p.x = input.pointer.x - p.w / 2;
  p.x = clamp(p.x, 0, W - p.w);

  if (input.pressed.a || input.pressed.up || input.pointer.pressed) launch(s, ev);

  // Balls.
  for (const b of s.balls) {
    if (b.stuck) {
      stickBall(s);
      continue;
    }
    moveBall(s, b, b.vx * dt, b.vy * dt, ev);
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); ev.push({ type: 'sfx', name: 'wall' }); }
    if (b.x > W - BALL) { b.x = W - BALL; b.vx = -Math.abs(b.vx); ev.push({ type: 'sfx', name: 'wall' }); }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); ev.push({ type: 'sfx', name: 'wall' }); }
    if (b.vy > 0 && b.y + BALL >= PADDLE_Y && b.y + BALL <= PADDLE_Y + PADDLE_H + 4 && b.x + BALL > p.x && b.x < p.x + p.w) {
      paddleBounce(s, b);
      ev.push({ type: 'sfx', name: 'blip' });
    }
    // Keep the ball from going too flat.
    if (Math.abs(b.vy) < Math.hypot(b.vx, b.vy) * 0.2) {
      const sp = Math.hypot(b.vx, b.vy);
      b.vy = Math.sign(b.vy || -1) * sp * 0.2;
      setSpeed(b, sp);
    }
    if (b.y > H) b.lost = true;
  }
  s.balls = s.balls.filter((b) => !b.lost);

  // Capsules.
  for (const c of s.capsules) {
    c.y += CAPSULE_SPEED * dt;
    if (overlaps(c, { x: p.x, y: PADDLE_Y, w: p.w, h: PADDLE_H })) {
      c.taken = true;
      applyPower(s, c.kind, ev);
    }
  }
  s.capsules = s.capsules.filter((c) => !c.taken && c.y < H);
  s.bricks = s.bricks.filter((b) => !b.dead);

  // Lost every ball.
  if (s.balls.length === 0) {
    s.lives -= 1;
    s.lostThisLayout = true;
    s.wide = 0;
    s.slow = 0;
    s.shake = 4;
    if (s.lives <= 0) {
      s.over = true;
      ev.push({ type: 'sfx', name: 'lose' });
      ev.push({ type: 'over', score: s.score, note: `Reached layout ${s.level + 1}` });
      return ev;
    }
    ev.push({ type: 'sfx', name: 'boom' });
    resetBall(s);
  }

  // Cleared the layout.
  if (!s.bricks.some((b) => !b.solid)) {
    s.score += 100;
    ev.push({ type: 'sfx', name: 'clear' });
    if (!s.lostThisLayout) ev.push({ type: 'trophy', id: 'breakout-clean' });
    if (s.level % LAYOUTS.length === LAYOUTS.length - 1) ev.push({ type: 'trophy', id: 'breakout-5' });
    s.level += 1;
    s.wide = 0;
    s.slow = 0;
    startLayout(s);
  }
  return ev;
}

export function hud(s) {
  return [
    { label: 'Score', value: s.score },
    { label: 'Layout', value: s.level + 1 },
    { label: 'Lives', value: s.lives },
  ];
}
