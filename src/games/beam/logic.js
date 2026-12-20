import { burst, updateParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { parseLevel, SIZE, starsFor, trace } from './board.js';
import { LEVELS } from './levels.js';

export const W = 240;
export const H = 240;
export const CELL = 26;
export const BOARD_X = 16;
export const BOARD_Y = 28;
export const COUNT = LEVELS.length;

// Buttons on the play screen's top bar.
export const BUTTONS = {
  menu: { x: 2, y: 4, w: 30, h: 17, label: 'MENU' },
  undo: { x: 166, y: 4, w: 30, h: 17, label: 'UNDO' },
  reset: { x: 199, y: 4, w: 39, h: 17, label: 'RESET' },
};

// Level select grid: 5 columns, 4 rows.
export const TILE = { cols: 5, w: 40, h: 40, gap: 4, x: 12, y: 50 };
export const tileRect = (i) => ({
  x: TILE.x + (i % TILE.cols) * (TILE.w + TILE.gap),
  y: TILE.y + Math.floor(i / TILE.cols) * (TILE.h + TILE.gap),
  w: TILE.w,
  h: TILE.h,
});

const BOARDS = LEVELS.map((l) => parseLevel(l.map));

function readStars(saved) {
  const raw = Array.isArray(saved?.stars) ? saved.stars : [];
  return Array.from({ length: COUNT }, (_, i) => (Number.isInteger(raw[i]) ? Math.max(0, Math.min(3, raw[i])) : 0));
}

/** Levels unlock in order: every finished level plus the next one. */
export const unlockedCount = (stars) => Math.min(COUNT, stars.findIndex((s) => s === 0) === -1 ? COUNT : stars.findIndex((s) => s === 0) + 1);
export const totalStars = (stars) => stars.reduce((a, b) => a + b, 0);

export function createState({ rng, options = {} }) {
  const stars = readStars(options.saved);
  return {
    rng,
    screen: 'select',
    stars,
    sel: Math.min(unlockedCount(stars), COUNT) - 1,
    level: 0,
    board: null,
    orient: [],
    moves: 0,
    history: [],
    beam: null,
    cursor: { x: 0, y: 0 },
    showCursor: false,
    earned: 0,
    newBest: false,
    particles: [],
    shake: 0,
    time: 0,
    clearAt: 0,
  };
}

export function startLevel(s, i) {
  s.level = i;
  s.board = BOARDS[i];
  s.orient = [...s.board.start];
  s.moves = 0;
  s.history = [];
  s.beam = trace(s.board, s.orient);
  s.screen = 'play';
  const first = s.board.turnable[0] ?? 0;
  s.cursor = { x: first % SIZE, y: Math.floor(first / SIZE) };
}

function retrace(s) {
  s.beam = trace(s.board, s.orient);
}

export function turn(s, k, ev) {
  s.orient[k] = !s.orient[k];
  s.moves += 1;
  s.history.push(k);
  retrace(s);
  ev.push({ type: 'sfx', name: 'rotate' });
  if (s.beam.solved) win(s, ev);
}

export function undo(s, ev) {
  if (!s.history.length) return;
  const k = s.history.pop();
  s.orient[k] = !s.orient[k];
  s.moves -= 1;
  retrace(s);
  ev.push({ type: 'sfx', name: 'select' });
}

export function reset(s, ev) {
  if (!s.moves && !s.history.length) return;
  s.orient = [...s.board.start];
  s.moves = 0;
  s.history = [];
  retrace(s);
  ev.push({ type: 'sfx', name: 'wall' });
}

function win(s, ev) {
  const earned = starsFor(s.moves, LEVELS[s.level].target);
  s.earned = earned;
  s.newBest = earned > s.stars[s.level];
  s.screen = 'clear';
  s.clearAt = s.time;
  for (const c of s.board.crystals) {
    burst(s.particles, s.rng, BOARD_X + (c % SIZE) * CELL + CELL / 2, BOARD_Y + Math.floor(c / SIZE) * CELL + CELL / 2, {
      n: 10,
      speed: 60,
      life: 0.7,
      colors: [P.sky, P.white, P.yellow],
    });
  }
  ev.push({ type: 'sfx', name: 'win' });
  if (s.newBest) {
    s.stars = s.stars.map((v, i) => (i === s.level ? earned : v));
    ev.push({ type: 'save', data: { stars: s.stars } });
    ev.push({ type: 'record', score: totalStars(s.stars) });
  }
  if (s.stars.every((v) => v > 0)) ev.push({ type: 'trophy', id: 'beam-all' });
  if (s.stars.filter((v) => v === 3).length >= 10) ev.push({ type: 'trophy', id: 'beam-3star' });
}

const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

export function cellAt(x, y) {
  const cx = Math.floor((x - BOARD_X) / CELL);
  const cy = Math.floor((y - BOARD_Y) / CELL);
  if (cx < 0 || cy < 0 || cx >= SIZE || cy >= SIZE) return null;
  return { x: cx, y: cy };
}

function turnAt(s, c, ev) {
  const cell = s.board.cells[c.y * SIZE + c.x];
  if (cell.fixed === false) turn(s, cell.turn, ev);
  else ev.push({ type: 'sfx', name: 'wall' });
}

function stepSelect(s, input, ev) {
  const open = unlockedCount(s.stars);
  const moveSel = (d) => {
    const next = s.sel + d;
    if (next >= 0 && next < open) {
      s.sel = next;
      ev.push({ type: 'sfx', name: 'select' });
    }
  };
  if (input.pressed.left) moveSel(-1);
  if (input.pressed.right) moveSel(1);
  if (input.pressed.up) moveSel(-TILE.cols);
  if (input.pressed.down) moveSel(TILE.cols);
  if (input.pressed.a) {
    startLevel(s, s.sel);
    ev.push({ type: 'sfx', name: 'blip' });
  }
  if (input.pointer.pressed) {
    for (let i = 0; i < COUNT; i++) {
      if (!inside(input.pointer, tileRect(i))) continue;
      if (i < open) {
        s.sel = i;
        startLevel(s, i);
        ev.push({ type: 'sfx', name: 'blip' });
      } else ev.push({ type: 'sfx', name: 'wall' });
    }
  }
}

function stepPlay(s, input, ev) {
  const key = (code) => input.keyPressed.has(code);
  if (key('KeyZ') || input.pressed.b) undo(s, ev);
  if (key('KeyR')) reset(s, ev);
  if (key('KeyL')) {
    s.screen = 'select';
    return;
  }
  const c = s.cursor;
  for (const [dir, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) {
    if (!input.pressed[dir]) continue;
    s.showCursor = true;
    c.x = Math.max(0, Math.min(SIZE - 1, c.x + dx));
    c.y = Math.max(0, Math.min(SIZE - 1, c.y + dy));
  }
  if (input.pressed.a) {
    s.showCursor = true;
    turnAt(s, c, ev);
    if (s.screen !== 'play') return;
  }
  if (input.pointer.pressed) {
    const p = input.pointer;
    if (inside(p, BUTTONS.menu)) s.screen = 'select';
    else if (inside(p, BUTTONS.undo)) undo(s, ev);
    else if (inside(p, BUTTONS.reset)) reset(s, ev);
    else {
      const hit = cellAt(p.x, p.y);
      if (hit) {
        s.showCursor = false;
        s.cursor = hit;
        turnAt(s, hit, ev);
      }
    }
  }
}

function stepClear(s, input, ev) {
  if (s.time - s.clearAt < 0.4) return;
  if (input.pressed.a || input.pointer.pressed) {
    if (s.level + 1 < COUNT) {
      s.sel = s.level + 1;
      startLevel(s, s.level + 1);
    } else {
      s.screen = 'select';
    }
    ev.push({ type: 'sfx', name: 'blip' });
  }
}

export function step(s, input, dt) {
  const ev = [];
  s.time += dt;
  updateParticles(s.particles, dt);
  if (s.screen === 'select') stepSelect(s, input, ev);
  else if (s.screen === 'play') stepPlay(s, input, ev);
  else stepClear(s, input, ev);
  return ev;
}

export function hud(s) {
  const items = [{ label: 'Stars', value: `${totalStars(s.stars)}/${COUNT * 3}` }];
  if (s.screen !== 'select') items.unshift({ label: 'Level', value: s.level + 1 }, { label: 'Moves', value: s.moves });
  return items;
}
