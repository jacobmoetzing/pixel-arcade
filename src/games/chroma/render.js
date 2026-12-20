import { clear, disc, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { COLORS, H, SHIP_Y, switchColor, W } from './logic.js';

/** A colour's shape, centred on (x, y). */
export function shape(ctx, kind, x, y, size, color) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.fillStyle = color;
  if (kind === 'square') {
    ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
  } else if (kind === 'circle') {
    disc(ctx, cx, cy, size, color);
  } else {
    for (let r = 0; r < size * 2; r++) {
      const half = Math.floor((r + 1) / 2);
      ctx.fillRect(cx - half, cy - size + r, half * 2 + 1, 1);
    }
  }
}

function gate(ctx, g, t) {
  const c = COLORS[g.color];
  const y = Math.round(g.y);
  const willChange = g.changeAt !== null && !g.changed;
  rect(ctx, 0, y - 4, W, 8, c.color);
  rect(ctx, 0, y - 4, W, 1, P.white);
  rect(ctx, 0, y + 3, W, 1, c.dark);
  for (let x = 10; x < W; x += 20) shape(ctx, c.shape, x, y, 2, P.ink);
  if (willChange && Math.floor(t * 10) % 2) {
    // Flicker hint: this gate is about to change.
    for (let x = 0; x < W; x += 6) rect(ctx, x, y - 6, 3, 1, COLORS[g.to].color);
  }
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.ink);
  // Side rails and moving dashes.
  const off = Math.floor(s.scroll) % 16;
  for (let y = -16 + off; y < H; y += 16) {
    rect(ctx, 6, y, 2, 8, P.night);
    rect(ctx, W - 8, y, 2, 8, P.night);
  }
  for (let i = 0; i < 30; i++) {
    const x = (i * 53) % W;
    const y = ((i * 97 + s.scroll * (i % 3 === 0 ? 0.6 : 0.3)) % H + H) % H;
    rect(ctx, x, y, 1, 1, i % 4 ? P.slate : P.mist);
  }

  for (const g of s.gates) gate(ctx, g, s.time);

  if (!s.over) {
    const c = COLORS[s.color];
    const size = s.pulse > 0 ? 7 : 6;
    // Engine flame.
    const f = Math.floor(s.time * 20) % 2;
    rect(ctx, W / 2 - 2, SHIP_Y + 7, 4, 3 + f, P.orange);
    rect(ctx, W / 2 - 1, SHIP_Y + 7, 2, 5 + f, P.yellow);
    shape(ctx, c.shape, W / 2, SHIP_Y, size, c.color);
    shape(ctx, c.shape, W / 2, SHIP_Y, 2, P.white);
  }
  drawParticles(ctx, s.particles);

  // Which colour each direction switches to.
  const prev = COLORS[switchColor(s.color, -1)];
  const next = COLORS[switchColor(s.color, 1)];
  drawText(ctx, '<', 14, H - 20, { color: P.mist });
  shape(ctx, prev.shape, 28, H - 18, 4, prev.color);
  drawText(ctx, '>', W - 14, H - 20, { color: P.mist, align: 'right' });
  shape(ctx, next.shape, W - 28, H - 18, 4, next.color);

  drawText(ctx, s.score, W / 2, 10, { scale: 3, align: 'center', color: P.white, shadow: P.plum });
  if (s.over) drawText(ctx, 'WRONG COLOUR', W / 2, H / 2 - 30, { scale: 2, align: 'center', color: P.yellow, shadow: P.plum });
}
