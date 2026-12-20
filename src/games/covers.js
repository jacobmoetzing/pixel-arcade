import { disc, line, rect, ring } from '../engine/draw.js';
import { P } from '../engine/palette.js';

// Cover art for each cartridge, drawn on a 64x40 canvas.
export const COVER_W = 64;
export const COVER_H = 40;

export const COVERS = {
  pong(ctx) {
    rect(ctx, 0, 0, 64, 40, P.ink);
    for (let y = 2; y < 40; y += 6) rect(ctx, 31, y, 2, 3, P.plum);
    rect(ctx, 4, 10, 2, 12, P.sky);
    rect(ctx, 58, 20, 2, 12, P.pink);
    line(ctx, 8, 16, 38, 26, P.slate, { every: 3 });
    rect(ctx, 39, 26, 3, 3, P.white);
  },
  snake(ctx) {
    rect(ctx, 0, 0, 64, 40, P.night);
    const body = [[10, 28], [14, 28], [18, 28], [22, 28], [26, 28], [26, 24], [26, 20], [30, 20], [34, 20], [38, 20], [42, 20]];
    body.forEach(([x, y], i) => rect(ctx, x, y, 4, 4, i === body.length - 1 ? P.green : P.lime));
    rect(ctx, 44, 21, 1, 1, P.ink);
    rect(ctx, 52, 20, 4, 4, P.red);
    rect(ctx, 54, 18, 1, 2, P.green);
  },
  breakout(ctx) {
    rect(ctx, 0, 0, 64, 40, P.ink);
    const rows = [P.red, P.orange, P.yellow, P.lime];
    rows.forEach((c, r) => { for (let i = 0; i < 8; i++) if (!(r === 3 && i === 5)) rect(ctx, 1 + i * 8, 3 + r * 4, 7, 3, c); });
    rect(ctx, 38, 26, 3, 3, P.white);
    rect(ctx, 28, 35, 14, 2, P.sky);
  },
  stackfall(ctx) {
    rect(ctx, 0, 0, 64, 40, P.night);
    const cells = [[0, 8, P.pink], [1, 8, P.pink], [2, 8, P.blue], [3, 8, P.blue], [5, 8, P.yellow], [6, 8, P.yellow], [7, 8, P.teal],
      [0, 7, P.orange], [1, 7, P.blue], [5, 7, P.yellow], [6, 7, P.teal], [7, 7, P.teal], [0, 6, P.orange],
      [3, 2, P.lime], [3, 3, P.lime], [4, 3, P.lime], [3, 4, P.lime], [2, 3, P.lime]];
    cells.forEach(([x, y, c]) => { rect(ctx, 16 + x * 4, y * 4 + 2, 4, 4, c); rect(ctx, 16 + x * 4, y * 4 + 2, 3, 1, P.white); });
    rect(ctx, 15, 0, 1, 40, P.slate);
    rect(ctx, 48, 0, 1, 40, P.slate);
  },
  skyhop(ctx) {
    rect(ctx, 0, 0, 64, 40, P.sky);
    rect(ctx, 0, 30, 64, 10, P.green);
    rect(ctx, 40, 0, 10, 10, P.slate);
    rect(ctx, 40, 24, 10, 16, P.mist);
    rect(ctx, 44, 20, 2, 4, P.red);
    rect(ctx, 16, 16, 10, 4, P.red);
    rect(ctx, 20, 13, 3, 3, P.white);
    rect(ctx, 26, 15, 2, 6, P.ink);
    rect(ctx, 12, 14, 3, 4, P.red);
    rect(ctx, 6, 17, 2, 2, P.white);
    rect(ctx, 2, 18, 2, 2, P.mist);
  },
  orbit(ctx) {
    rect(ctx, 0, 0, 64, 40, P.ink);
    [[5, 5], [50, 8], [30, 35], [58, 30], [20, 3]].forEach(([x, y]) => rect(ctx, x, y, 1, 1, P.mist));
    disc(ctx, 16, 22, 7, P.blue);
    ring(ctx, 16, 22, 12, P.slate, { dash: 2 });
    disc(ctx, 48, 16, 5, P.orange);
    ring(ctx, 48, 16, 9, P.slate, { dash: 2 });
    line(ctx, 26, 14, 40, 14, P.white, { every: 2 });
    rect(ctx, 40, 13, 3, 3, P.white);
  },
  echo(ctx) {
    rect(ctx, 0, 0, 64, 40, P.night);
    for (let x = 0; x < 64; x += 8) rect(ctx, x, 0, 1, 40, P.ink);
    for (let y = 0; y < 40; y += 8) rect(ctx, 0, y, 64, 1, P.ink);
    rect(ctx, 12, 26, 5, 5, P.red);
    rect(ctx, 22, 10, 5, 5, P.red);
    rect(ctx, 44, 28, 5, 5, P.plum);
    rect(ctx, 32, 18, 5, 5, P.teal);
    rect(ctx, 50, 10, 3, 3, P.yellow);
  },
  chroma(ctx) {
    rect(ctx, 0, 0, 64, 40, P.ink);
    rect(ctx, 0, 6, 64, 3, P.blue);
    rect(ctx, 0, 18, 64, 3, P.yellow);
    rect(ctx, 0, 30, 64, 3, P.red);
    rect(ctx, 30, 24, 5, 5, P.yellow);
    rect(ctx, 31, 29, 3, 2, P.orange);
  },
  beam(ctx) {
    rect(ctx, 0, 0, 64, 40, P.night);
    rect(ctx, 2, 8, 6, 6, P.slate);
    line(ctx, 8, 11, 44, 11, P.red);
    line(ctx, 44, 11, 44, 30, P.red);
    line(ctx, 41, 8, 47, 14, P.white);
    line(ctx, 44, 30, 22, 30, P.red);
    line(ctx, 41, 33, 47, 27, P.white);
    rect(ctx, 18, 28, 4, 4, P.sky);
    rect(ctx, 19, 27, 2, 6, P.sky);
  },
  tether(ctx) {
    rect(ctx, 0, 0, 64, 40, P.plum);
    rect(ctx, 0, 24, 64, 8, P.night);
    for (let x = 0; x < 64; x += 4) { rect(ctx, x + 1, 35, 2, 1, P.mist); rect(ctx, x, 36, 4, 4, P.slate); }
    ring(ctx, 34, 8, 2, P.yellow);
    line(ctx, 34, 10, 22, 24, P.white);
    disc(ctx, 22, 25, 2, P.red);
    ring(ctx, 56, 12, 2, P.yellow);
  },
};
