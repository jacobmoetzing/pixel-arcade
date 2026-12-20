import { clear, frame, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { FADE_IN, ghostPos, H, isSolid, ORB, SIZE, W, WALL } from './logic.js';

export function draw(ctx, s) {
  clear(ctx, W, H, s.flash > 0 ? P.plum : P.night);
  for (let x = WALL; x < W - WALL; x += 12) rect(ctx, x, WALL, 1, H - WALL * 2, '#232141');
  for (let y = WALL; y < H - WALL; y += 12) rect(ctx, WALL, y, W - WALL * 2, 1, '#232141');
  frame(ctx, 0, 0, W, H, P.ink, WALL);
  frame(ctx, WALL - 1, WALL - 1, W - WALL * 2 + 2, H - WALL * 2 + 2, P.slate);

  // The path being recorded now: it becomes the next ghost.
  for (let i = 0; i < s.path.length; i += 6) rect(ctx, s.path[i].x + 2, s.path[i].y + 2, 2, 2, '#2d4b63');

  for (const g of s.ghosts) {
    const p = ghostPos(g);
    if (g.fading) {
      if (Math.floor(s.time * 12) % 2) frame(ctx, p.x, p.y, SIZE, SIZE, P.slate);
      continue;
    }
    if (!isSolid(g)) {
      // Fading in: a flickering outline that can't hurt you yet.
      const on = Math.floor(s.time * (6 + (g.age / FADE_IN) * 10)) % 2;
      frame(ctx, p.x, p.y, SIZE, SIZE, on ? P.pink : P.plum);
      continue;
    }
    const tail = g.path[(g.i - 4 + g.path.length) % g.path.length];
    rect(ctx, tail.x + 1, tail.y + 1, SIZE - 2, SIZE - 2, '#6b2440');
    rect(ctx, p.x, p.y, SIZE, SIZE, P.red);
    rect(ctx, p.x + 1, p.y + 2, 1, 1, P.ink);
    rect(ctx, p.x + 4, p.y + 2, 1, 1, P.ink);
  }

  if (s.orb) {
    const big = Math.floor(s.time * 4) % 2;
    rect(ctx, s.orb.x - big, s.orb.y - big, ORB + big * 2, ORB + big * 2, P.orange);
    rect(ctx, s.orb.x + 1, s.orb.y + 1, ORB - 2, ORB - 2, P.yellow);
    rect(ctx, s.orb.x + 1, s.orb.y + 1, 1, 1, P.white);
  }

  if (!s.over) {
    const p = s.player;
    rect(ctx, p.x, p.y, SIZE, SIZE, P.teal);
    rect(ctx, p.x, p.y, SIZE, 1, P.sky);
    rect(ctx, p.x + 1, p.y + 2, 1, 1, P.white);
    rect(ctx, p.x + 4, p.y + 2, 1, 1, P.white);
  }
  drawParticles(ctx, s.particles);

  if (s.score === 0 && !s.over) drawText(ctx, 'GRAB THE ORB', W / 2, H - 20, { align: 'center', color: P.mist });
  if (s.over) drawText(ctx, 'CAUGHT!', W / 2, H / 2 - 10, { scale: 3, align: 'center', color: P.yellow, shadow: P.plum });
}
