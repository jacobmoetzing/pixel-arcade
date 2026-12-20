import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';

export const COLS = 12;
export const ROWS = 20;
export const CELL = 10;
export const WELL_X = 8;
export const WELL_Y = 20;
export const W = 216;
export const H = 240;
export const LOCK_DELAY = 0.5;
export const LINES_PER_LEVEL = 10;
export const FIVE_LEVEL = 3;
export const LINE_POINTS = [0, 100, 300, 500, 800];
const MAX_LOCK_RESETS = 12;
const DAS = 0.17;
const ARR = 0.05;
const SOFT_INTERVAL = 0.04;

// Twelve shapes: 2 of three cells, 5 of four, 5 of five.
export const SHAPES = {
  I3: { size: 3, color: P.teal, rows: ['...', '###', '...'] },
  V3: { size: 2, color: P.lime, rows: ['#.', '##'] },
  I4: { size: 4, color: P.sky, rows: ['....', '####', '....', '....'] },
  O4: { size: 2, color: P.yellow, rows: ['##', '##'] },
  T4: { size: 3, color: P.pink, rows: ['.#.', '###', '...'] },
  S4: { size: 3, color: P.green, rows: ['.##', '##.', '...'] },
  L4: { size: 3, color: P.orange, rows: ['..#', '###', '...'] },
  P5: { size: 3, color: P.blue, rows: ['##.', '##.', '#..'] },
  U5: { size: 3, color: P.red, rows: ['#.#', '###', '...'] },
  X5: { size: 3, color: P.mist, rows: ['.#.', '###', '.#.'] },
  W5: { size: 3, color: P.brown, rows: ['#..', '##.', '.##'] },
  L5: { size: 4, color: P.white, rows: ['...#', '####', '....', '....'] },
};
export const SMALL = ['I3', 'V3', 'I4', 'O4', 'T4', 'S4', 'L4'];
export const ALL = Object.keys(SHAPES);
const KICKS = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];

/** Cells of a shape at a rotation (0-3, clockwise), relative to its box. */
export function shapeCells(name, rot) {
  const { size, rows } = SHAPES[name];
  const out = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (rows[r][c] !== '#') continue;
      let x = c;
      let y = r;
      for (let i = 0; i < ((rot % 4) + 4) % 4; i++) [x, y] = [size - 1 - y, x];
      out.push({ x, y });
    }
  }
  return out;
}

export const emptyWell = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

export function cellsOf(piece) {
  return shapeCells(piece.name, piece.rot).map((c) => ({ x: piece.x + c.x, y: piece.y + c.y }));
}

export function fits(well, piece) {
  return cellsOf(piece).every((c) => c.x >= 0 && c.x < COLS && c.y < ROWS && (c.y < 0 || !well[c.y][c.x]));
}

export function createState({ rng }) {
  const s = {
    rng,
    well: emptyWell(),
    bag: [],
    piece: null,
    next: null,
    hold: null,
    held: false,
    score: 0,
    lines: 0,
    level: 1,
    fallTimer: 0,
    lockTimer: 0,
    lockResets: 0,
    das: 0,
    over: false,
    particles: [],
    shake: 0,
    time: 0,
    flash: [],
    dealt: [],
  };
  s.next = deal(s);
  spawn(s, deal(s));
  s.next = deal(s);
  return s;
}

/** Shuffled sets: every available shape comes once before any repeats. */
export function deal(s) {
  if (!s.bag.length) s.bag = s.rng.shuffle(s.level >= FIVE_LEVEL ? ALL : SMALL);
  const name = s.bag.pop();
  s.dealt.push(name);
  if (s.dealt.length > 40) s.dealt.shift();
  return name;
}

function makePiece(name) {
  const cells = shapeCells(name, 0);
  const minY = Math.min(...cells.map((c) => c.y));
  const size = SHAPES[name].size;
  return { name, rot: 0, x: Math.floor((COLS - size) / 2), y: -minY };
}

/** Put a new piece at the top; returns false (game over) if it has no room. */
export function spawn(s, name) {
  s.piece = makePiece(name);
  s.fallTimer = 0;
  s.lockTimer = 0;
  s.lockResets = 0;
  return fits(s.well, s.piece);
}

export function tryMove(s, dx, dy) {
  const moved = { ...s.piece, x: s.piece.x + dx, y: s.piece.y + dy };
  if (!fits(s.well, moved)) return false;
  s.piece = moved;
  return true;
}

/** Rotate with wall kicks; returns false if no position fits. */
export function tryRotate(s, dir = 1) {
  const rot = (s.piece.rot + dir + 4) % 4;
  for (const [kx, ky] of KICKS) {
    const p = { ...s.piece, rot, x: s.piece.x + kx, y: s.piece.y + ky };
    if (fits(s.well, p)) {
      s.piece = p;
      return true;
    }
  }
  return false;
}

const grounded = (s) => !fits(s.well, { ...s.piece, y: s.piece.y + 1 });

function afterMove(s) {
  if (grounded(s) && s.lockResets < MAX_LOCK_RESETS) {
    s.lockTimer = 0;
    s.lockResets += 1;
  }
}

/** Remove full rows; returns how many were cleared. */
export function clearLines(well) {
  const full = [];
  for (let y = 0; y < ROWS; y++) if (well[y].every(Boolean)) full.push(y);
  for (const y of full) {
    well.splice(y, 1);
    well.unshift(Array(COLS).fill(null));
  }
  return full;
}

export const gravityInterval = (level) => Math.max(0.05, 0.8 * 0.85 ** (level - 1));

function lock(s, ev) {
  const color = SHAPES[s.piece.name].color;
  for (const c of cellsOf(s.piece)) if (c.y >= 0) s.well[c.y][c.x] = color;
  const full = clearLines(s.well);
  const n = full.length;
  if (n) {
    s.score += LINE_POINTS[Math.min(n, 4)] * s.level;
    s.lines += n;
    s.flash = full.map((y) => ({ y, t: 0.2 }));
    for (const y of full) {
      for (let x = 0; x < COLS; x += 2) {
        burst(s.particles, s.rng, WELL_X + x * CELL + 5, WELL_Y + y * CELL + 5, { n: 2, speed: 60, life: 0.5, colors: [P.white, P.yellow], gravity: 100 });
      }
    }
    s.shake = n >= 4 ? 4 : 1.5;
    ev.push({ type: 'sfx', name: 'clear' });
    if (n >= 4) ev.push({ type: 'trophy', id: 'stack-4' });
    const level = 1 + Math.floor(s.lines / LINES_PER_LEVEL);
    if (level > s.level) {
      s.level = level;
      ev.push({ type: 'sfx', name: 'win' });
      if (level >= 10) ev.push({ type: 'trophy', id: 'stack-10' });
    }
  } else {
    ev.push({ type: 'sfx', name: 'lock' });
  }
  s.held = false;
  if (!spawn(s, s.next)) {
    s.over = true;
    s.shake = 4;
    ev.push({ type: 'sfx', name: 'lose' });
    ev.push({ type: 'over', score: s.score, note: `Level ${s.level}, ${s.lines} lines` });
    return;
  }
  s.next = deal(s);
}

export function hardDrop(s, ev) {
  let rows = 0;
  while (tryMove(s, 0, 1)) rows++;
  s.score += rows * 2;
  lock(s, ev);
}

function holdPiece(s, ev) {
  if (s.held) return;
  const current = s.piece.name;
  if (s.hold) spawn(s, s.hold);
  else {
    spawn(s, s.next);
    s.next = deal(s);
  }
  s.hold = current;
  s.held = true;
  ev.push({ type: 'sfx', name: 'select' });
}

export function ghostY(s) {
  let y = s.piece.y;
  while (fits(s.well, { ...s.piece, y: y + 1 })) y++;
  return y;
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 20);
  updateParticles(s.particles, dt);
  s.flash = s.flash.filter((f) => (f.t -= dt) > 0);
  if (s.over) return ev;

  if (input.pressed.b) holdPiece(s, ev);

  if (input.pressed.up && tryRotate(s, 1)) {
    ev.push({ type: 'sfx', name: 'rotate' });
    afterMove(s);
  }

  // Sideways: move once, then repeat while held.
  const dir = input.held.left && !input.held.right ? -1 : input.held.right && !input.held.left ? 1 : 0;
  if (input.pressed.left || input.pressed.right) {
    const d = input.pressed.left ? -1 : 1;
    if (tryMove(s, d, 0)) afterMove(s);
    s.das = DAS;
  } else if (dir) {
    s.das -= dt;
    while (s.das <= 0) {
      if (tryMove(s, dir, 0)) afterMove(s);
      s.das += ARR;
    }
  }

  if (input.pressed.a) {
    hardDrop(s, ev);
    return ev;
  }

  const interval = input.held.down ? Math.min(SOFT_INTERVAL, gravityInterval(s.level)) : gravityInterval(s.level);
  if (grounded(s)) {
    s.lockTimer += dt;
    if (s.lockTimer >= LOCK_DELAY) lock(s, ev);
  } else {
    s.fallTimer += dt;
    while (s.fallTimer >= interval) {
      s.fallTimer -= interval;
      if (!tryMove(s, 0, 1)) break;
    }
  }
  return ev;
}

export function hud(s) {
  return [
    { label: 'Score', value: s.score },
    { label: 'Level', value: s.level },
    { label: 'Lines', value: s.lines },
  ];
}
