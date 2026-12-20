import { clear, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { fuelRect, GROUND_Y, H, OBSTACLE_W, PLANE_X, W } from './logic.js';

const PLANE = [
  'rr..............',
  'rrr.......ww....',
  'rrrrrrrrrrwwrrrk',
  'rrrrrrrrrrrrrrrk',
  '.yyyyyyyyyyrrr.k',
  '....rrrrrrr.....',
  '.....d...d......',
];
const COLORS = { r: P.red, w: P.sky, y: P.white, k: P.ink, d: P.ink };

/** Draw the plane tilted by shifting columns up or down. */
function drawPlane(ctx, x, y, tilt, propFrame) {
  for (let r = 0; r < PLANE.length; r++) {
    for (let c = 0; c < PLANE[r].length; c++) {
      const ch = PLANE[r][c];
      if (ch === '.') continue;
      if (ch === 'k' && (r + propFrame) % 2) continue;
      const dy = Math.round((c - 8) * tilt);
      ctx.fillStyle = COLORS[ch];
      ctx.fillRect(Math.round(x) + c, Math.round(y) + r + dy, 1, 1);
    }
  }
}

function hills(ctx, offset, base, amp, period, color) {
  ctx.fillStyle = color;
  for (let x = 0; x < W; x += 2) {
    const wx = x + offset;
    const h = Math.round(base - amp * (0.5 + 0.5 * Math.sin(wx / period) * Math.cos(wx / (period * 2.3))));
    ctx.fillRect(x, h, 2, GROUND_Y - h);
  }
}

function tower(ctx, x, top) {
  rect(ctx, x + 4, top, OBSTACLE_W - 8, GROUND_Y - top, P.slate);
  for (let y = top + 2; y < GROUND_Y; y += 8) {
    rect(ctx, x + 5, y, OBSTACLE_W - 10, 1, P.mist);
    rect(ctx, x + 6, y + 4, OBSTACLE_W - 12, 1, P.night);
  }
  rect(ctx, x, top, OBSTACLE_W, 4, P.mist);
  rect(ctx, x, top + 4, OBSTACLE_W, 1, P.slate);
  rect(ctx, x + OBSTACLE_W / 2 - 1, top - 4, 2, 4, P.mist);
  rect(ctx, x + OBSTACLE_W / 2 - 1, top - 6, 2, 2, P.red);
}

function cloud(ctx, x, bottom, t) {
  rect(ctx, x + 2, 0, OBSTACLE_W - 4, bottom - 4, P.slate);
  rect(ctx, x - 3, bottom - 12, OBSTACLE_W + 6, 8, P.slate);
  rect(ctx, x - 1, bottom - 6, 8, 6, P.slate);
  rect(ctx, x + 8, bottom - 5, 10, 5, P.slate);
  rect(ctx, x + 2, bottom - 12, OBSTACLE_W - 4, 2, P.mist);
  for (let y = 6; y < bottom - 14; y += 10) rect(ctx, x + 4 + ((y / 10) % 2) * 6, y, 6, 3, '#4d5178');
  if (Math.floor(t * 3 + x) % 9 === 0) {
    rect(ctx, x + 10, bottom, 2, 4, P.yellow);
    rect(ctx, x + 8, bottom + 4, 2, 4, P.yellow);
  }
}

export function draw(ctx, s) {
  clear(ctx, W, H, P.sky);
  // Sky bands.
  rect(ctx, 0, 0, W, 60, '#4fb6e6');
  rect(ctx, 0, 60, W, 2, P.sky);
  // Background clouds.
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 70 - s.scroll * 0.2) % 280 + 280) % 280 - 40;
    const cy = 30 + i * 37;
    rect(ctx, cx, cy, 34, 8, P.white);
    rect(ctx, cx + 6, cy - 5, 18, 6, P.white);
  }
  hills(ctx, s.scroll * 0.25, GROUND_Y - 28, 50, 31, '#7fc3b9');
  hills(ctx, s.scroll * 0.5 + 300, GROUND_Y - 8, 34, 19, P.green);

  for (const o of s.obstacles) {
    cloud(ctx, o.x, o.gapY - o.gap / 2, s.time);
    tower(ctx, o.x, o.gapY + o.gap / 2);
    if (o.fuel && !o.fuel.taken) {
      const f = fuelRect(o);
      const bob = Math.round(Math.sin(s.time * 5) * 1);
      rect(ctx, f.x, f.y + bob, f.w, f.h, P.orange);
      rect(ctx, f.x + 1, f.y + 1 + bob, 2, f.h - 2, P.yellow);
      rect(ctx, f.x + 2, f.y - 2 + bob, 2, 2, P.ink);
    }
  }

  // Ground.
  rect(ctx, 0, GROUND_Y, W, H - GROUND_Y, P.brown);
  rect(ctx, 0, GROUND_Y, W, 4, P.lime);
  const off = Math.floor(s.scroll) % 8;
  for (let x = -off; x < W; x += 8) rect(ctx, x, GROUND_Y + 4, 4, 2, P.green);

  for (const st of s.streaks) rect(ctx, st.x, st.y, st.len, 1, 'rgba(244,241,230,0.8)');
  if (s.wind.warn > 0 || s.wind.active > 0) {
    drawText(ctx, s.wind.dir < 0 ? 'UPDRAFT!' : 'DOWNDRAFT!', W / 2, 40, { align: 'center', color: P.white, shadow: P.ink });
  }

  const tilt = Math.max(-0.35, Math.min(0.35, s.plane.vy / 500));
  drawPlane(ctx, PLANE_X, s.plane.y, tilt, Math.floor(s.time * 30));
  drawParticles(ctx, s.particles);

  drawText(ctx, s.score, W / 2, 14, { scale: 3, align: 'center', color: P.white, shadow: P.ink });
  if (!s.started) {
    drawText(ctx, 'TAP OR SPACE', W / 2, H / 2 + 20, { scale: 1, align: 'center', color: P.ink });
    drawText(ctx, 'TO TAKE OFF', W / 2, H / 2 + 28, { scale: 1, align: 'center', color: P.ink });
  }
}
