import { clear, rect } from '../../engine/draw.js';
import { drawText } from '../../engine/font.js';
import { drawParticles } from '../../engine/particles.js';
import { P } from '../../engine/palette.js';
import { BALL, H, LX, PH, PW, RX, W } from './logic.js';

export function draw(ctx, s) {
  clear(ctx, W, H, s.flash > 0 ? P.night : P.ink);
  for (let y = 4; y < H; y += 12) rect(ctx, W / 2 - 1, y, 2, 6, P.plum);

  const twoP = s.mode === '2p';
  drawText(ctx, s.left.score, W / 2 - 16, 10, { scale: 5, align: 'right', color: P.sky });
  drawText(ctx, s.right.score, W / 2 + 16, 10, { scale: 5, color: P.pink });
  drawText(ctx, twoP ? 'P1' : 'YOU', W / 2 - 16, 40, { align: 'right', color: P.slate });
  drawText(ctx, twoP ? 'P2' : s.mode.toUpperCase(), W / 2 + 16, 40, { color: P.slate });

  rect(ctx, LX, s.left.y, PW, PH, P.sky);
  rect(ctx, RX, s.right.y, PW, PH, P.pink);

  if (s.serveTimer > 0 && !s.over) {
    if (Math.floor(s.time * 6) % 2 === 0) rect(ctx, s.ball.x, s.ball.y, BALL, BALL, P.white);
  } else if (!s.over) {
    s.trail.forEach((t, i) => i > 0 && rect(ctx, t.x + 1, t.y + 1, BALL - 2, BALL - 2, i === 1 ? P.mist : P.slate));
    rect(ctx, s.ball.x, s.ball.y, BALL, BALL, P.white);
  }
  drawParticles(ctx, s.particles);

  if (s.over) {
    const txt = twoP ? `PLAYER ${s.winner === 'left' ? 1 : 2} WINS` : s.winner === 'left' ? 'YOU WIN!' : 'CPU WINS';
    drawText(ctx, txt, W / 2, H / 2 + 20, { scale: 3, align: 'center', color: P.yellow, shadow: P.plum });
  }
}
