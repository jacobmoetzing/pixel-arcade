import { clear, disc, rect, ring } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { H, LOST_AFTER, W } from './logic.js';

// Fixed star field, repeated every 320x180 with parallax.
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 97) % W,
  y: (i * 57 + (i % 7) * 13) % H,
  c: i % 5 === 0 ? P.white : i % 3 ? P.slate : P.mist,
  d: i % 3 === 0 ? 0.5 : 0.25,
}));

function planet(ctx, pl, ox, oy, t, active) {
  const x = pl.x - ox;
  const y = pl.y - oy;
  ring(ctx, x, y, pl.ring, active ? P.slate : P.mist, { dash: 2, offset: Math.floor(t * 8) });
  disc(ctx, x, y, pl.r, pl.color);
  // Shadow on the lower right, highlight on the upper left.
  ctx.fillStyle = 'rgba(15,14,26,0.35)';
  const r = Math.round(pl.r);
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
    const start = Math.round(x) + Math.max(-half, Math.round(half * 0.2 - dy * 0.6));
    const end = Math.round(x) + half;
    if (end > start) ctx.fillRect(start, Math.round(y) + dy, end - start + 1, 1);
  }
  rect(ctx, x - pl.r * 0.45, y - pl.r * 0.5, 2, 2, 'rgba(244,241,230,0.6)');
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.ink);
  for (const st of STARS) {
    const x = (((st.x - s.cam.x * st.d) % W) + W) % W;
    const y = (((st.y - s.cam.y * st.d) % H) + H) % H;
    rect(ctx, x, y, 1, 1, st.c);
  }

  const ox = Math.round(s.cam.x);
  const oy = Math.round(s.cam.y);
  for (const pl of s.planets) planet(ctx, pl, ox, oy, s.time, pl === s.current);

  const sh = s.ship;
  if (sh.mode === 'orbit' && !s.over) {
    // Aim guide along the direction of travel.
    const len = Math.hypot(sh.vx, sh.vy) || 1;
    for (let d = 6; d < 40; d += 4) rect(ctx, sh.x + (sh.vx / len) * d - ox, sh.y + (sh.vy / len) * d - oy, 1, 1, P.mist);
  }
  s.trail.forEach((p, i) => {
    if (i % 2) return;
    rect(ctx, p.x - ox, p.y - oy, 1, 1, i < 6 ? P.mist : P.slate);
  });
  if (!s.over) {
    const warn = sh.mode === 'fly' && sh.fly > LOST_AFTER - 1 && Math.floor(s.time * 10) % 2;
    rect(ctx, sh.x - 1 - ox, sh.y - 1 - oy, 3, 3, warn ? P.red : P.white);
  }
  drawParticles(ctx, s.particles, ox, oy);

  if (s.popup) drawText(ctx, s.popup.text, s.popup.x - ox, s.popup.y - oy, { align: 'center', color: P.yellow, shadow: P.ink });

  if (sh.mode === 'fly' && !s.over) {
    const left = Math.max(0, LOST_AFTER - sh.fly);
    drawText(ctx, left.toFixed(1), W - 6, 6, { align: 'right', color: left < 1 ? P.red : P.mist, scale: 2 });
  }
  drawText(ctx, s.score, 6, 6, { scale: 2, color: P.white });
  if (s.captures === 0 && sh.mode === 'orbit' && !s.over) {
    drawText(ctx, 'LET GO TO FLY TOWARD THE NEXT RING', W / 2, H - 12, { align: 'center', color: P.mist });
  }
  if (s.over) drawText(ctx, 'LOST IN SPACE', W / 2, H / 2 - 8, { scale: 3, align: 'center', color: P.yellow, shadow: P.plum });
}
