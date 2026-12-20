import { clear, disc, frame, rect, ring } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { DX, DY, SIZE } from './board.js';
import { LEVELS } from './levels.js';
import { BOARD_X, BOARD_Y, BUTTONS, CELL, COUNT, H, tileRect, totalStars, unlockedCount, W } from './logic.js';

const STAR = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
const PORTAL_COLORS = { 1: P.pink, 2: P.lime };

function star(ctx, x, y, on, scale = 1) {
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (STAR[r][c] === '#') rect(ctx, x + c * scale, y + r * scale, scale, scale, on ? P.yellow : P.plum);
}

function button(ctx, b) {
  rect(ctx, b.x, b.y, b.w, b.h, P.plum);
  rect(ctx, b.x, b.y + b.h - 1, b.w, 1, P.ink);
  drawText(ctx, b.label, b.x + b.w / 2, b.y + 6, { align: 'center', color: P.white });
}

/** A diagonal mirror line across a cell; `slash` means / (bottom-left to top-right). */
function diagonal(ctx, x, y, slash, color, dashed = false) {
  for (let i = 3; i < CELL - 3; i++) {
    if (dashed && Math.floor(i / 2) % 2) continue;
    const px = x + i;
    const py = slash ? y + CELL - 1 - i : y + i;
    rect(ctx, px, py - 1, 2, 3, color);
  }
}

function drawCell(ctx, s, i, cell) {
  const x = BOARD_X + (i % SIZE) * CELL;
  const y = BOARD_Y + Math.floor(i / SIZE) * CELL;
  const cx = x + CELL / 2;
  const cy = y + CELL / 2;
  switch (cell.type) {
    case 'wall':
      rect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, P.slate);
      rect(ctx, x + 1, y + 1, CELL - 2, 2, P.mist);
      rect(ctx, x + 1, y + 12, CELL - 2, 1, P.plum);
      rect(ctx, x + 12, y + 3, 1, 9, P.plum);
      rect(ctx, x + 6, y + 13, 1, 11, P.plum);
      rect(ctx, x + 18, y + 13, 1, 11, P.plum);
      break;
    case 'emitter': {
      rect(ctx, x + 5, y + 5, CELL - 10, CELL - 10, P.slate);
      frame(ctx, x + 5, y + 5, CELL - 10, CELL - 10, P.mist);
      const d = cell.dir;
      rect(ctx, cx - 2 + DX[d] * 9, cy - 2 + DY[d] * 9, 4, 4, P.red);
      rect(ctx, cx - 2, cy - 2, 4, 4, P.red);
      break;
    }
    case 'crystal': {
      const lit = s.beam?.lit.has(i);
      const c1 = lit ? P.sky : P.blue;
      const c2 = lit ? P.white : '#2a4a9a';
      for (let r = -7; r <= 7; r++) {
        const half = 6 - Math.abs(r) * 0.8;
        if (half > 0) rect(ctx, cx - half, cy + r, half * 2, 1, r < 0 ? c2 : c1);
      }
      if (lit && Math.floor(s.time * 4 + i) % 3 === 0) rect(ctx, cx + 5, cy - 8, 1, 1, P.white);
      break;
    }
    case 'mirror':
    case 'splitter': {
      const slash = cell.fixed ? cell.slash : s.orient[cell.turn];
      if (!cell.fixed) {
        disc(ctx, cx, cy, 10, '#2b2650');
        ring(ctx, cx, cy, 10, cell.type === 'mirror' ? P.orange : P.teal);
      }
      const color = cell.fixed ? P.mist : cell.type === 'mirror' ? P.yellow : P.sky;
      diagonal(ctx, x, y, slash, color, cell.type === 'splitter');
      break;
    }
    case 'portal': {
      const color = PORTAL_COLORS[cell.pair];
      const spin = Math.floor(s.time * 6);
      ring(ctx, cx, cy, 9, color, { dash: 2, offset: spin });
      ring(ctx, cx, cy, 5, color, { dash: 2, offset: -spin });
      rect(ctx, cx - 1, cy - 1, 2, 2, P.white);
      break;
    }
    default:
  }
}

function drawBeam(ctx, s) {
  const center = (x, y) => [BOARD_X + x * CELL + CELL / 2, BOARD_Y + y * CELL + CELL / 2];
  const flicker = Math.floor(s.time * 20) % 2;
  for (const seg of s.beam.segs) {
    const [x0, y0] = center(seg.x, seg.y);
    const len = seg.end === 'cell' ? CELL : CELL / 2;
    const x1 = x0 + DX[seg.d] * len;
    const y1 = y0 + DY[seg.d] * len;
    const lx = Math.min(x0, x1);
    const ly = Math.min(y0, y1);
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    if (seg.d % 2 === 0) {
      rect(ctx, lx, ly - 1, w + 1, 3, 'rgba(232,72,77,0.55)');
      rect(ctx, lx, ly, w + 1, 1, flicker ? P.white : P.pink);
    } else {
      rect(ctx, lx - 1, ly, 3, h + 1, 'rgba(232,72,77,0.55)');
      rect(ctx, lx, ly, 1, h + 1, flicker ? P.white : P.pink);
    }
  }
}

function drawSelect(ctx, s) {
  drawText(ctx, 'BEAM', W / 2, 8, { scale: 3, align: 'center', color: P.sky, shadow: P.plum });
  drawText(ctx, `STARS ${totalStars(s.stars)} / ${COUNT * 3}`, W / 2, 32, { align: 'center', color: P.yellow });
  const open = unlockedCount(s.stars);
  for (let i = 0; i < COUNT; i++) {
    const r = tileRect(i);
    const locked = i >= open;
    rect(ctx, r.x, r.y, r.w, r.h, locked ? P.ink : i === s.sel ? P.plum : P.night);
    frame(ctx, r.x, r.y, r.w, r.h, i === s.sel ? P.yellow : locked ? P.night : P.slate, i === s.sel ? 2 : 1);
    if (locked) {
      rect(ctx, r.x + 16, r.y + 18, 9, 8, P.slate);
      frame(ctx, r.x + 17, r.y + 12, 7, 7, P.slate);
      continue;
    }
    drawText(ctx, i + 1, r.x + r.w / 2, r.y + 8, { scale: 2, align: 'center', color: P.white });
    for (let k = 0; k < 3; k++) star(ctx, r.x + 4 + k * 11, r.y + 27, k < s.stars[i]);
  }
  drawText(ctx, 'ARROWS + SPACE OR TAP', W / 2, H - 10, { align: 'center', color: P.slate });
}

function drawPlay(ctx, s) {
  // Board.
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      rect(ctx, BOARD_X + x * CELL, BOARD_Y + y * CELL, CELL, CELL, (x + y) % 2 ? P.night : '#211f3a');
    }
  }
  frame(ctx, BOARD_X - 2, BOARD_Y - 2, SIZE * CELL + 4, SIZE * CELL + 4, P.slate, 2);
  drawBeam(ctx, s);
  s.board.cells.forEach((cell, i) => drawCell(ctx, s, i, cell));
  if (s.showCursor && s.screen === 'play') {
    frame(ctx, BOARD_X + s.cursor.x * CELL, BOARD_Y + s.cursor.y * CELL, CELL, CELL, Math.floor(s.time * 4) % 2 ? P.white : P.yellow, 2);
  }

  // Top bar.
  button(ctx, BUTTONS.menu);
  button(ctx, BUTTONS.undo);
  button(ctx, BUTTONS.reset);
  drawText(ctx, `LEVEL ${s.level + 1}`, 99, 4, { align: 'center', color: P.white });
  drawText(ctx, `MOVES ${s.moves}  PAR ${LEVELS[s.level].target}`, 99, 13, { align: 'center', color: s.moves > LEVELS[s.level].target ? P.orange : P.mist });
}

function drawClear(ctx, s) {
  rect(ctx, 30, 78, 180, 92, P.ink);
  frame(ctx, 30, 78, 180, 92, P.yellow, 2);
  drawText(ctx, s.level + 1 === COUNT ? 'ALL LIT!' : 'LEVEL CLEAR', W / 2, 88, { scale: 2, align: 'center', color: P.yellow });
  for (let k = 0; k < 3; k++) star(ctx, W / 2 - 34 + k * 24, 106, k < s.earned, 4);
  drawText(ctx, `MOVES ${s.moves}  PAR ${LEVELS[s.level].target}`, W / 2, 134, { align: 'center', color: P.white });
  if (s.newBest) drawText(ctx, 'NEW BEST', W / 2, 143, { align: 'center', color: P.lime });
  if (Math.floor(s.time * 2) % 2 === 0) drawText(ctx, s.level + 1 === COUNT ? 'TAP FOR LEVELS' : 'TAP OR SPACE FOR NEXT', W / 2, 156, { align: 'center', color: P.mist });
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.ink);
  if (s.screen === 'select') drawSelect(ctx, s);
  else {
    drawPlay(ctx, s);
    if (s.screen === 'clear') drawClear(ctx, s);
  }
  drawParticles(ctx, s.particles);
}
