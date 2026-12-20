import { clear, frame, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { CELL, cellsOf, COLS, ghostY, H, ROWS, SHAPES, shapeCells, W, WELL_X, WELL_Y } from './logic.js';

function block(ctx, x, y, color, size = CELL) {
  rect(ctx, x, y, size, size, color);
  rect(ctx, x, y, size - 1, 1, 'rgba(255,255,255,0.45)');
  rect(ctx, x, y, 1, size - 1, 'rgba(255,255,255,0.25)');
  rect(ctx, x, y + size - 1, size, 1, 'rgba(0,0,0,0.35)');
  rect(ctx, x + size - 1, y, 1, size, 'rgba(0,0,0,0.35)');
}

function preview(ctx, name, x, y, label, dim = false) {
  drawText(ctx, label, x, y, { color: P.mist });
  frame(ctx, x - 2, y + 8, 60, 44, P.plum);
  if (!name) return;
  const cells = shapeCells(name, 0);
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  const size = 8;
  const ox = x - 2 + 30 - ((maxX - minX + 1) * size) / 2;
  const oy = y + 8 + 22 - ((maxY - minY + 1) * size) / 2;
  for (const c of cells) block(ctx, ox + (c.x - minX) * size, oy + (c.y - minY) * size, dim ? P.slate : SHAPES[name].color, size);
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.ink);

  // Well.
  rect(ctx, WELL_X, WELL_Y, COLS * CELL, ROWS * CELL, P.night);
  for (let x = 1; x < COLS; x++) rect(ctx, WELL_X + x * CELL, WELL_Y, 1, ROWS * CELL, '#232141');
  frame(ctx, WELL_X - 2, WELL_Y - 2, COLS * CELL + 4, ROWS * CELL + 4, P.slate, 2);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = s.well[y][x];
      if (c) block(ctx, WELL_X + x * CELL, WELL_Y + y * CELL, s.over ? P.slate : c);
    }
  }
  for (const f of s.flash) rect(ctx, WELL_X, WELL_Y + f.y * CELL, COLS * CELL, CELL, P.white);

  if (!s.over && s.piece) {
    const gy = ghostY(s);
    const color = SHAPES[s.piece.name].color;
    for (const c of cellsOf({ ...s.piece, y: gy })) {
      if (c.y >= 0) frame(ctx, WELL_X + c.x * CELL + 1, WELL_Y + c.y * CELL + 1, CELL - 2, CELL - 2, color);
    }
    for (const c of cellsOf(s.piece)) if (c.y >= 0) block(ctx, WELL_X + c.x * CELL, WELL_Y + c.y * CELL, color);
  }

  drawParticles(ctx, s.particles);

  // Side panel.
  const px = 146;
  preview(ctx, s.next, px, 20, 'NEXT');
  preview(ctx, s.hold, px, 82, 'HOLD (C)', s.held);
  drawText(ctx, 'SCORE', px, 146, { color: P.mist });
  drawText(ctx, s.score, px, 154, { color: P.white, scale: 2 });
  drawText(ctx, 'LEVEL', px, 172, { color: P.mist });
  drawText(ctx, s.level, px, 180, { color: P.yellow, scale: 2 });
  drawText(ctx, 'LINES', px, 198, { color: P.mist });
  drawText(ctx, s.lines, px, 206, { color: P.white, scale: 2 });

  drawText(ctx, 'STACKFALL', WELL_X + (COLS * CELL) / 2, 6, { align: 'center', color: P.pink });

  if (s.over) {
    rect(ctx, WELL_X, WELL_Y + 84, COLS * CELL, 30, P.ink);
    drawText(ctx, 'TOPPED OUT', WELL_X + (COLS * CELL) / 2, WELL_Y + 93, { scale: 2, align: 'center', color: P.yellow });
  }
}
