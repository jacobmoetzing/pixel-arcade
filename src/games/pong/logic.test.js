import { createRng } from '../../engine/rng.js';
import { makeFrame } from '../../engine/input.js';
import { AI, BALL, createState, H, LX, MAX_SPEED, moveCpu, paddleBounce, PH, PW, predictY, step, W, WIN_SCORE } from './logic.js';

const DT = 1 / 60;
const fresh = (mode = 'normal') => createState({ rng: createRng(1), options: { mode } });

describe('pong', () => {
  it('bounces straight back from the paddle centre and steeper toward the edges', () => {
    const centre = paddleBounce(50 + PH / 2 - BALL / 2, 50, 120, 1);
    expect(centre.vy).toBeCloseTo(0);
    expect(centre.vx).toBeCloseTo(120);

    const edge = paddleBounce(50 + PH, 50, 120, 1);
    const angle = Math.atan2(edge.vy, edge.vx);
    expect(angle).toBeGreaterThan(Math.PI / 4);
    expect(angle).toBeLessThanOrEqual(Math.PI / 3 + 1e-9);
  });

  it('returns the ball off the player paddle and speeds it up', () => {
    const s = fresh();
    s.serveTimer = 0;
    s.left.y = 80;
    s.ball = { x: LX + PW + 1, y: 80 + PH / 2, vx: -150, vy: 0 };
    s.speed = 150;
    step(s, makeFrame(), DT);
    expect(s.ball.vx).toBeGreaterThan(0);
    expect(s.speed).toBeCloseTo(159);
    expect(s.rally).toBe(1);
  });

  it('caps the ball speed', () => {
    const s = fresh();
    s.serveTimer = 0;
    s.speed = MAX_SPEED;
    s.left.y = 80;
    s.ball = { x: LX + PW + 1, y: 90, vx: -MAX_SPEED, vy: 0 };
    step(s, makeFrame(), DT);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeCloseTo(MAX_SPEED);
  });

  it('scores a point, resets the rally and serves toward the player who conceded', () => {
    const s = fresh();
    s.serveTimer = 0;
    s.rally = 5;
    s.left.y = 0;
    s.ball = { x: -2, y: 150, vx: -200, vy: 0 };
    const ev = step(s, makeFrame(), DT);
    expect(s.right.score).toBe(1);
    expect(s.rally).toBe(0);
    expect(s.serveDir).toBe(-1);
    expect(ev).toContainEqual({ type: 'sfx', name: 'score' });
  });

  it('ends at 7 and reports the longest rally', () => {
    const s = fresh('hard');
    s.serveTimer = 0;
    s.left.score = WIN_SCORE - 1;
    s.bestRally = 12;
    s.right.y = 0;
    s.ball = { x: W + 1, y: 150, vx: 200, vy: 0 };
    const ev = step(s, makeFrame(), DT);
    expect(s.over).toBe(true);
    expect(ev).toContainEqual({ type: 'trophy', id: 'pong-hard' });
    expect(ev.find((e) => e.type === 'over').score).toBe(12);
  });

  it('predicts the crossing point with wall bounces', () => {
    const y = predictY({ x: 0, y: 10, vx: 100, vy: -100 }, 100);
    // Travels up 100px: hits the top after 10px and comes back down 90px.
    expect(y).toBeCloseTo(90 + BALL / 2);
  });

  it.each(Object.keys(AI))('keeps the %s computer paddle under its speed limit', (mode) => {
    const s = fresh(mode);
    s.ball = { x: 300, y: 0, vx: 200, vy: 0 };
    s.right.y = H - PH;
    let prev = s.right.y;
    for (let i = 0; i < 120; i++) {
      moveCpu(s, DT);
      expect(Math.abs(s.right.y - prev)).toBeLessThanOrEqual(AI[mode].speed * DT + 1e-9);
      prev = s.right.y;
    }
  });
});
