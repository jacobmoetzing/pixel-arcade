// Beam puzzle rules, independent of drawing and input.
//
// Level legend (8x8):
//   .  empty           #  wall              C  crystal
//   > < ^ v  emitter, firing that way
//   / \  fixed mirror  a  turnable mirror, starts as /    b  turnable, starts as \
//   S T  fixed splitter (/ and \)   s t  turnable splitter, starts as / or \
//   1 2  portal pairs: a beam entering one leaves from the other
export const SIZE = 8;

// Directions: 0 right, 1 down, 2 left, 3 up.
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];
const EMIT = { '>': 0, v: 1, '<': 2, '^': 3 };

/** '/' turns right<->up and left<->down; '\' turns right<->down and left<->up. */
export const reflect = (d, slash) => (slash ? d ^ 3 : d ^ 1);

export function parseLevel(text) {
  const rows = text.trim().split('\n').map((r) => r.trim());
  if (rows.length !== SIZE || rows.some((r) => r.length !== SIZE)) throw new Error(`Level must be ${SIZE}x${SIZE}:\n${text}`);
  const cells = [];
  const emitters = [];
  const crystals = [];
  const turnable = []; // cell indexes, in reading order
  const start = []; // starting orientation of each turnable piece: true = '/'
  const portals = {};
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const i = y * SIZE + x;
      let cell = { type: 'empty' };
      if (ch === '#') cell = { type: 'wall' };
      else if (ch === 'C') {
        cell = { type: 'crystal' };
        crystals.push(i);
      } else if (ch in EMIT) {
        cell = { type: 'emitter', dir: EMIT[ch] };
        emitters.push({ x, y, d: EMIT[ch] });
      } else if (ch === '/' || ch === '\\') cell = { type: 'mirror', slash: ch === '/', fixed: true };
      else if (ch === 'S' || ch === 'T') cell = { type: 'splitter', slash: ch === 'S', fixed: true };
      else if (ch === 'a' || ch === 'b' || ch === 's' || ch === 't') {
        cell = { type: ch === 'a' || ch === 'b' ? 'mirror' : 'splitter', fixed: false, turn: turnable.length };
        turnable.push(i);
        start.push(ch === 'a' || ch === 's');
      } else if (ch === '1' || ch === '2') {
        cell = { type: 'portal', pair: Number(ch) };
        (portals[ch] ??= []).push(i);
      } else if (ch !== '.') throw new Error(`Unknown level character "${ch}"`);
      cells.push(cell);
    });
  });
  for (const [k, list] of Object.entries(portals)) {
    if (list.length !== 2) throw new Error(`Portal ${k} needs exactly two ends`);
    cells[list[0]].to = list[1];
    cells[list[1]].to = list[0];
  }
  return { cells, emitters, crystals, turnable, start };
}

/**
 * Follow every beam from every emitter. `orient[k]` is true when turnable
 * piece k is '/'. Each (cell, direction) is visited once, so loops end.
 * Returns the lit crystals and the segments to draw, in cell units.
 */
export function trace(board, orient) {
  const lit = new Set();
  const segs = [];
  const seen = new Set();
  const queue = board.emitters.map((e) => ({ x: e.x, y: e.y, d: e.d }));
  while (queue.length) {
    const { x, y, d } = queue.pop();
    const nx = x + DX[d];
    const ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) {
      segs.push({ x, y, d, end: 'edge' });
      continue;
    }
    const key = (ny * SIZE + nx) * 4 + d;
    if (seen.has(key)) continue;
    seen.add(key);
    const i = ny * SIZE + nx;
    const cell = board.cells[i];
    if (cell.type === 'wall' || cell.type === 'emitter') {
      segs.push({ x, y, d, end: 'block' });
      continue;
    }
    segs.push({ x, y, d, end: 'cell' });
    if (cell.type === 'crystal') lit.add(i);
    if (cell.type === 'mirror' || cell.type === 'splitter') {
      const slash = cell.fixed ? cell.slash : orient[cell.turn];
      queue.push({ x: nx, y: ny, d: reflect(d, slash) });
      if (cell.type === 'splitter') queue.push({ x: nx, y: ny, d });
    } else if (cell.type === 'portal') {
      queue.push({ x: cell.to % SIZE, y: Math.floor(cell.to / SIZE), d });
    } else {
      queue.push({ x: nx, y: ny, d });
    }
  }
  return { lit, segs, solved: board.crystals.every((c) => lit.has(c)) };
}

/**
 * Fewest taps that solve a level. Each tap turns one piece by 90°, which
 * swaps / and \, so a solution is a set of pieces to turn once each: try
 * every set and keep the smallest that works.
 */
export function solve(board, from = board.start) {
  const n = board.turnable.length;
  let best = Infinity;
  let solutions = 0;
  for (let mask = 0; mask < 1 << n; mask++) {
    let bits = 0;
    for (let m = mask; m; m &= m - 1) bits++;
    const orient = from.map((o, k) => ((mask >> k) & 1 ? !o : o));
    if (trace(board, orient).solved) {
      solutions++;
      best = Math.min(best, bits);
    }
  }
  return { moves: best, solutions };
}

export function starsFor(moves, target) {
  if (moves <= target) return 3;
  if (moves <= target + 3) return 2;
  return 1;
}
