import { clear, disc, line, rect, ring } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { findHook, H, SPIKE_Y, W } from './logic.js';

function skyline(ctx, offset, base, color, seed) {
  ctx.fillStyle = color;
  const step = 14;
  const start = Math.floor(offset / step);
  for (let i = start - 1; i < start + W / step + 2; i++) {
    const h = 20 + ((i * seed * 7919) % 37 + 37) % 37;
    const w = 10 + ((i * 31) % 4 + 4) % 4;
    ctx.fillRect(Math.round(i * step - offset), base - h, w, h + 40);
  }
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.plum);
  rect(ctx, 0, 0, W, 50, '#2f2650');
  rect(ctx, 0, 50, W, 2, '#352b58');
  skyline(ctx, s.cam * 0.2, 140, '#2a2248', 3);
  skyline(ctx, s.cam * 0.45, 158, P.night, 5);

  const ox = Math.round(s.cam);
  // Distance markers every 50 m.
  for (let m = Math.floor(ox / 500) * 500; m < ox + W + 500; m += 500) {
    const x = m + 21 - ox;
    if (m <= 0 || x < -20 || x > W + 20) continue;
    rect(ctx, x, SPIKE_Y - 24, 1, 24, P.slate);
    drawText(ctx, `${m / 10}M`, x + 3, SPIKE_Y - 24, { color: P.mist });
  }

  // Spikes.
  rect(ctx, 0, SPIKE_Y + 6, W, H - SPIKE_Y, P.ink);
  for (let x = -((ox % 8) + 8) % 8; x < W; x += 8) {
    rect(ctx, x + 3, SPIKE_Y, 2, 2, P.mist);
    rect(ctx, x + 2, SPIKE_Y + 2, 4, 2, P.slate);
    rect(ctx, x + 1, SPIKE_Y + 4, 6, 2, P.slate);
  }

  const p = s.player;
  const target = !s.hook && !s.over ? findHook(s.hooks, p) : null;
  for (const h of s.hooks) {
    const x = h.x - ox;
    if (x < -10 || x > W + 10) continue;
    if (h === target) ring(ctx, x, h.y, 5 + (Math.floor(s.time * 8) % 2), P.white);
    ring(ctx, x, h.y, 3, h === s.hook ? P.white : P.yellow);
    rect(ctx, x, h.y - 3, 1, 1, P.orange);
  }

  if (s.hook) line(ctx, p.x - ox, p.y, s.hook.x - ox, s.hook.y, P.white);

  s.trail.forEach((t, i) => i > 1 && i % 2 === 0 && rect(ctx, t.x - ox, t.y, 1, 1, P.mist));
  if (!s.over) {
    disc(ctx, p.x - ox, p.y, 3, P.red);
    rect(ctx, p.x - ox, p.y - 2, 2, 1, P.white);
  }
  if (p.y < -2) {
    // Off the top of the screen: show where.
    rect(ctx, p.x - ox - 1, 1, 3, 2, P.white);
  }
  drawParticles(ctx, s.particles, ox, 0);

  drawText(ctx, `${s.metres}M`, 6, 6, { scale: 2, color: P.white, shadow: P.ink });
  if (s.grace) drawText(ctx, 'HOLD TO GRAB, LET GO TO FLY', W / 2, 8, { align: 'center', color: P.yellow });
  if (s.over) drawText(ctx, 'SPIKED!', W / 2, H / 2 - 20, { scale: 3, align: 'center', color: P.yellow, shadow: P.ink });
}
