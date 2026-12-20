import { approach, clamp } from '../../engine/math.js';
import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const W = 320;
export const H = 180;
export const PW = 4;
export const PH = 28;
export const BALL = 4;
export const LX = 8;
export const RX = W - LX - PW;
export const START_SPEED = 120;
export const MAX_SPEED = 300;
export const WIN_SCORE = 7;
const PLAYER_SPEED = 190;
const POINTER_SPEED = 600;
const MAX_ANGLE = Math.PI / 3;

export const AI = {
  easy: { delay: 0.25, speed: 90, error: 18 },
  normal: { delay: 0.12, speed: 140, error: 8 },
  hard: { delay: 0.04, speed: 200, error: 3 },
};

export function createState({ rng, options = {} }) {
  return {
    rng,
    mode: options.mode ?? 'normal',
    left: { y: H / 2 - PH / 2, score: 0, target: null },
    right: { y: H / 2 - PH / 2, score: 0, target: null },
    ball: { x: W / 2 - BALL / 2, y: H / 2 - BALL / 2, vx: 0, vy: 0 },
    speed: START_SPEED,
    rally: 0,
    bestRally: 0,
    serveTimer: 1,
    serveDir: rng.chance(0.5) ? 1 : -1,
    cpu: { target: H / 2, timer: 0 },
    over: false,
    winner: null,
    particles: [],
    trail: [],
    shake: 0,
    flash: 0,
    time: 0,
  };
}

/** Velocity after hitting a paddle: the further from centre, the steeper (up to 60°). */
export function paddleBounce(ballY, paddleY, speed, dir) {
  const rel = clamp((ballY + BALL / 2 - (paddleY + PH / 2)) / (PH / 2 + BALL / 2), -1, 1);
  const angle = rel * MAX_ANGLE;
  return { vx: Math.cos(angle) * speed * dir, vy: Math.sin(angle) * speed };
}

/** Where the ball will cross x, bouncing off top and bottom walls. */
export function predictY(ball, x) {
  if (ball.vx === 0) return H / 2;
  const t = (x - ball.x) / ball.vx;
  if (t < 0) return H / 2;
  const span = H - BALL;
  let y = ball.y + ball.vy * t;
  y = ((y % (2 * span)) + 2 * span) % (2 * span);
  if (y > span) y = 2 * span - y;
  return y + BALL / 2;
}

function movePaddle(p, up, down, dt) {
  if (up || down) {
    p.target = null;
    p.y += (down - up) * PLAYER_SPEED * dt;
  } else if (p.target !== null) {
    p.y = approach(p.y, p.target - PH / 2, POINTER_SPEED * dt);
  }
  p.y = clamp(p.y, 0, H - PH);
}

export function moveCpu(s, dt) {
  const ai = AI[s.mode] ?? AI.normal;
  s.cpu.timer -= dt;
  if (s.cpu.timer <= 0) {
    s.cpu.timer = ai.delay;
    s.cpu.target = s.ball.vx > 0 ? predictY(s.ball, RX) + s.rng.range(-1, 1) * ai.error : H / 2;
  }
  s.right.y = clamp(approach(s.right.y, s.cpu.target - PH / 2, ai.speed * dt), 0, H - PH);
}

function serve(s) {
  const angle = s.rng.range(-0.5, 0.5);
  s.speed = START_SPEED;
  s.ball.vx = Math.cos(angle) * s.speed * s.serveDir;
  s.ball.vy = Math.sin(angle) * s.speed;
}

function point(s, scorer, ev) {
  s[scorer].score += 1;
  s.serveDir = scorer === 'left' ? 1 : -1; // toward whoever conceded
  s.ball = { x: W / 2 - BALL / 2, y: H / 2 - BALL / 2, vx: 0, vy: 0 };
  s.serveTimer = 0.9;
  s.rally = 0;
  s.trail = [];
  s.flash = 0.25;
  s.shake = 3;
  ev.push({ type: 'sfx', name: 'score' });
  if (s[scorer].score >= WIN_SCORE) {
    s.over = true;
    s.winner = scorer;
    const twoP = s.mode === '2p';
    if (!twoP && scorer === 'left' && s.mode === 'hard') ev.push({ type: 'trophy', id: 'pong-hard' });
    ev.push({ type: 'sfx', name: scorer === 'left' || twoP ? 'win' : 'lose' });
    const note = twoP ? `PLAYER ${scorer === 'left' ? 1 : 2} WINS` : scorer === 'left' ? 'YOU WIN' : 'CPU WINS';
    ev.push({ type: 'over', score: s.bestRally, note: `${note} ${s.left.score}-${s.right.score}` });
  }
}

function hitPaddle(s, paddle, dir, x, ev) {
  s.speed = Math.min(s.speed * 1.06, MAX_SPEED);
  Object.assign(s.ball, paddleBounce(s.ball.y, paddle.y, s.speed, dir));
  s.ball.x = x;
  s.rally += 1;
  s.bestRally = Math.max(s.bestRally, s.rally);
  if (s.rally === 20 && s.mode !== '2p') ev.push({ type: 'trophy', id: 'pong-rally' });
  burst(s.particles, s.rng, x + (dir > 0 ? 0 : BALL), s.ball.y + 2, { n: 6, speed: 50, life: 0.3, colors: [P.white, dir > 0 ? P.sky : P.pink] });
  ev.push({ type: 'sfx', name: 'hit' });
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  s.flash = Math.max(0, s.flash - dt);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  const twoP = s.mode === '2p';
  // Touch/mouse: each pointer steers the paddle on its half.
  for (const p of input.pointers) {
    if (!twoP || p.x < W / 2) s.left.target = p.y;
    else s.right.target = p.y;
  }
  if (!twoP && input.pointer.moved && input.pointers.length === 0) s.left.target = input.pointer.y;

  if (twoP) {
    movePaddle(s.left, input.keys.has('KeyW'), input.keys.has('KeyS'), dt);
    movePaddle(s.right, input.keys.has('ArrowUp'), input.keys.has('ArrowDown'), dt);
  } else {
    movePaddle(s.left, input.held.up, input.held.down, dt);
    moveCpu(s, dt);
  }

  if (s.serveTimer > 0) {
    s.serveTimer -= dt;
    if (s.serveTimer <= 0) serve(s);
    return ev;
  }

  const b = s.ball;
  const prevX = b.x;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  s.trail.unshift({ x: b.x, y: b.y });
  s.trail.length = Math.min(s.trail.length, 4);

  if (b.y < 0 || b.y > H - BALL) {
    b.y = clamp(b.y, 0, H - BALL);
    b.vy = -b.vy;
    ev.push({ type: 'sfx', name: 'wall' });
  }

  const overlapsY = (p) => b.y + BALL > p.y && b.y < p.y + PH;
  const leftFace = LX + PW;
  if (b.vx < 0 && prevX >= leftFace - 1 && b.x < leftFace && overlapsY(s.left)) hitPaddle(s, s.left, 1, leftFace, ev);
  if (b.vx > 0 && prevX + BALL <= RX + 1 && b.x + BALL > RX && overlapsY(s.right)) hitPaddle(s, s.right, -1, RX - BALL, ev);

  if (b.x + BALL < 0) point(s, 'right', ev);
  else if (b.x > W) point(s, 'left', ev);
  return ev;
}

export function hud(s) {
  return [
    { label: 'Rally', value: s.rally },
    { label: 'Best rally', value: s.bestRally },
  ];
}
