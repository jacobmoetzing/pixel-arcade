import { clear, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { BALL, H, PADDLE_H, PADDLE_Y, POWERS, ROW_COLORS, W } from './logic.js';

export function draw(ctx, s) {
  clear(ctx, W, H, P.ink);
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < W; x += 16) rect(ctx, x, y, 1, 1, P.night);

  for (const b of s.bricks) {
    if (b.solid) {
      rect(ctx, b.x, b.y, b.w, b.h, P.slate);
      rect(ctx, b.x, b.y, b.w, 1, P.mist);
      rect(ctx, b.x + 2, b.y + 3, b.w - 4, 2, P.plum);
      continue;
    }
    const color = ROW_COLORS[b.row % ROW_COLORS.length];
    rect(ctx, b.x, b.y, b.w, b.h, color);
    rect(ctx, b.x, b.y, b.w, 1, P.white);
    rect(ctx, b.x, b.y + b.h - 1, b.w, 1, P.ink);
    if (b.hp > 1) {
      rect(ctx, b.x + 2, b.y + 2, b.w - 4, b.h - 4, P.ink);
      rect(ctx, b.x + 3, b.y + 3, b.w - 6, b.h - 6, color);
    }
  }

  for (const c of s.capsules) {
    rect(ctx, c.x, c.y, c.w, c.h, POWERS[c.kind]);
    rect(ctx, c.x, c.y, c.w, 1, P.white);
    drawText(ctx, c.kind, c.x + c.w / 2, c.y, { align: 'center', color: P.ink });
  }

  const p = s.paddle;
  const flash = s.wide > 0 && s.wide < 2 && Math.floor(s.time * 8) % 2;
  rect(ctx, p.x, PADDLE_Y, p.w, PADDLE_H, flash ? P.white : P.sky);
  rect(ctx, p.x + 2, PADDLE_Y + 1, p.w - 4, 1, P.white);
  rect(ctx, p.x, PADDLE_Y + PADDLE_H - 1, p.w, 1, P.blue);

  for (const b of s.balls) {
    rect(ctx, b.x, b.y, BALL, BALL, s.slow > 0 ? P.lime : P.white);
  }

  drawParticles(ctx, s.particles);

  // Lives as small paddles.
  for (let i = 0; i < Math.min(s.lives, 8); i++) rect(ctx, 4 + i * 10, H - 8, 8, 3, P.sky);
  if (s.slow > 0) drawText(ctx, `SLOW ${Math.ceil(s.slow)}`, W - 4, H - 10, { align: 'right', color: P.lime });
  if (s.wide > 0) drawText(ctx, `WIDE ${Math.ceil(s.wide)}`, W - 4, H - 18, { align: 'right', color: P.sky });

  if (s.banner > 0 && !s.over) {
    drawText(ctx, `LAYOUT ${s.level + 1}`, W / 2, H / 2 + 30, { scale: 2, align: 'center', color: P.yellow, shadow: P.plum });
  }
  if (s.balls[0]?.stuck && !s.over && Math.floor(s.time * 2) % 2 === 0) {
    drawText(ctx, 'SPACE OR TAP TO LAUNCH', W / 2, H / 2 + 50, { align: 'center', color: P.mist });
  }
  if (s.over) drawText(ctx, 'GAME OVER', W / 2, H / 2, { scale: 3, align: 'center', color: P.yellow, shadow: P.plum });
}
