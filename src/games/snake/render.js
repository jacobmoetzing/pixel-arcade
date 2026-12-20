import { clear, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { BONUS_TIME, CELL, COLS, H, ROWS, W } from './logic.js';

export function draw(ctx, s) {
  clear(ctx, W, H, P.night);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) if ((x + y) % 2 === 0) rect(ctx, x * CELL, y * CELL, CELL, CELL, '#211f3a');
  }

  if (s.food) {
    const { x, y } = s.food;
    rect(ctx, x * CELL + 2, y * CELL + 3, 6, 6, P.red);
    rect(ctx, x * CELL + 3, y * CELL + 2, 4, 1, P.red);
    rect(ctx, x * CELL + 3, y * CELL + 4, 1, 1, P.white);
    rect(ctx, x * CELL + 5, y * CELL, 1, 2, P.green);
  }

  if (s.bonus && (s.bonus.timer > 1.5 || Math.floor(s.time * 8) % 2 === 0)) {
    const { x, y } = s.bonus;
    rect(ctx, x * CELL + 1, y * CELL + 1, 8, 8, P.yellow);
    rect(ctx, x * CELL + 3, y * CELL + 3, 4, 4, P.pink);
    rect(ctx, x * CELL + 2, y * CELL + 2, 1, 1, P.white);
    // Shrinking timer bar under the fruit.
    rect(ctx, x * CELL, y * CELL + CELL - 1, Math.ceil((CELL * s.bonus.timer) / BONUS_TIME), 1, P.white);
  }

  const n = s.snake.length;
  s.snake.forEach((c, i) => {
    const head = i === 0;
    const color = head ? P.green : i % 2 ? P.lime : '#8cc443';
    const inset = head && s.pop > 0 ? 0 : 1;
    rect(ctx, c.x * CELL + inset, c.y * CELL + inset, CELL - inset * 2, CELL - inset * 2, s.over && i < 1 ? P.red : color);
    if (i === n - 1 && n > 1) rect(ctx, c.x * CELL + 3, c.y * CELL + 3, 4, 4, P.green);
  });

  const head = s.snake[0];
  const d = s.dir;
  const ex = head.x * CELL + 5 + d.x * 2;
  const ey = head.y * CELL + 5 + d.y * 2;
  const px = d.y !== 0 ? 2 : 0;
  const py = d.x !== 0 ? 2 : 0;
  rect(ctx, ex - px - (d.x === 0 ? 1 : 0), ey - py - (d.y === 0 ? 1 : 0), 2, 2, P.ink);
  rect(ctx, ex + px - (d.x === 0 ? 1 : 0), ey + py - (d.y === 0 ? 1 : 0), 2, 2, P.ink);

  drawParticles(ctx, s.particles);

  if (s.over) drawText(ctx, 'OUCH!', W / 2, H / 2 - 8, { scale: 3, align: 'center', color: P.yellow, shadow: P.plum });
}
