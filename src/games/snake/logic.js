import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const CELL = 10;
export const COLS = 20;
export const ROWS = 20;
export const W = COLS * CELL;
export const H = ROWS * CELL;
export const START_SPEED = 8; // moves per second
export const MAX_SPEED = 16;
export const SPEED_PER_FOOD = 0.25;
export const FOOD_POINTS = 10;
export const BONUS_EVERY = 5;
export const BONUS_TIME = 5;
const QUEUE_MAX = 2;

export const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

export function createState({ rng }) {
  const y = Math.floor(ROWS / 2);
  const s = {
    rng,
    snake: [
      { x: 8, y },
      { x: 7, y },
      { x: 6, y },
      { x: 5, y },
    ],
    dir: DIRS.right,
    queue: [],
    timer: 0,
    speed: START_SPEED,
    grow: 0,
    food: null,
    bonus: null,
    eaten: 0,
    bonusEaten: 0,
    score: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    pop: 0,
  };
  s.food = freeCell(s);
  return s;
}

/** A random cell that is not on the snake or the bonus fruit. */
export function freeCell(s) {
  const taken = new Set(s.snake.map((c) => c.y * COLS + c.x));
  if (s.bonus) taken.add(s.bonus.y * COLS + s.bonus.x);
  if (s.food) taken.add(s.food.y * COLS + s.food.x);
  const free = [];
  for (let i = 0; i < COLS * ROWS; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = s.rng.pick(free);
  return { x: i % COLS, y: Math.floor(i / COLS) };
}

/** Queue a turn. Reversing into yourself and repeats are ignored. */
export function queueTurn(s, name) {
  const d = DIRS[name];
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (s.queue.length >= QUEUE_MAX) return false;
  if (d === last || (d.x === -last.x && d.y === -last.y)) return false;
  s.queue.push(d);
  return true;
}

export function bonusValue(timer) {
  return Math.round(10 + 40 * Math.max(0, timer) / BONUS_TIME);
}

const at = (a, b) => a && b && a.x === b.x && a.y === b.y;

function advance(s, ev) {
  if (s.queue.length) s.dir = s.queue.shift();
  const head = s.snake[0];
  const next = {
    x: (head.x + s.dir.x + COLS) % COLS,
    y: (head.y + s.dir.y + ROWS) % ROWS,
  };
  // The tail moves out of the way unless the snake is growing.
  const body = s.grow > 0 ? s.snake : s.snake.slice(0, -1);
  if (body.some((c) => at(c, next))) {
    s.over = true;
    s.shake = 4;
    burst(s.particles, s.rng, head.x * CELL + 5, head.y * CELL + 5, { n: 24, speed: 80, life: 0.8, colors: [P.lime, P.green, P.white] });
    ev.push({ type: 'sfx', name: 'lose' });
    ev.push({ type: 'over', score: s.score, note: `Length ${s.snake.length}` });
    return;
  }
  s.snake.unshift(next);

  if (at(next, s.food)) {
    s.eaten += 1;
    s.score += FOOD_POINTS;
    s.grow += 1;
    s.speed = Math.min(MAX_SPEED, START_SPEED + s.eaten * SPEED_PER_FOOD);
    s.pop = 0.15;
    burst(s.particles, s.rng, next.x * CELL + 5, next.y * CELL + 5, { n: 8, speed: 50, life: 0.35, colors: [P.red, P.white] });
    ev.push({ type: 'sfx', name: 'blip' });
    s.food = null;
    s.food = freeCell(s);
    if (s.eaten % BONUS_EVERY === 0 && !s.bonus) {
      const c = freeCell(s);
      if (c) s.bonus = { ...c, timer: BONUS_TIME };
    }
  } else if (at(next, s.bonus)) {
    const value = bonusValue(s.bonus.timer);
    s.score += value;
    s.bonusEaten += 1;
    s.grow += 2;
    burst(s.particles, s.rng, next.x * CELL + 5, next.y * CELL + 5, { n: 14, speed: 70, life: 0.5, colors: [P.yellow, P.pink, P.white] });
    s.bonus = null;
    ev.push({ type: 'sfx', name: 'coin' });
    if (s.bonusEaten === 5) ev.push({ type: 'trophy', id: 'snake-bonus' });
  }

  if (s.grow > 0) s.grow -= 1;
  else s.snake.pop();
  if (s.snake.length >= 30) ev.push({ type: 'trophy', id: 'snake-30' });
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  s.pop = Math.max(0, s.pop - dt);
  updateParticles(s.particles, dt);
  if (s.over) return ev;

  for (const name of ['left', 'right', 'up', 'down']) if (input.pressed[name]) queueTurn(s, name);

  if (s.bonus) {
    s.bonus.timer -= dt;
    if (s.bonus.timer <= 0) s.bonus = null;
  }

  s.timer += dt;
  const interval = 1 / s.speed;
  while (s.timer >= interval && !s.over) {
    s.timer -= interval;
    advance(s, ev);
  }
  return ev;
}

export function hud(s) {
  return [
    { label: 'Score', value: s.score },
    { label: 'Length', value: s.snake.length },
  ];
}
