import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { LAYOUTS } from './levels.js';
import { BALL, BRICK_H, createState, levelSpeed, moveBall, SLOW_TIME, step, WIDE_TIME, WIDE_W, PADDLE_W } from './logic.js';

const DT = 1 / 60;
const fresh = () => createState({ rng: createRng(3) });
const brick = (x, y, extra = {}) => ({ x, y, w: 22, h: BRICK_H, row: 0, hp: 1, solid: false, ...extra });

describe('breakout', () => {
  it('cannot pass through a brick even at very high speed', () => {
    const s = fresh();
    s.bricks = [brick(100, 100)];
    const b = { x: 108, y: 140, vx: 0, vy: -3000, stuck: false };
    // 3000 px/s for one step is 50 px: far more than the brick is tall.
    moveBall(s, b, 0, b.vy * DT, []);
    expect(s.bricks[0].dead).toBe(true);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThanOrEqual(100 + BRICK_H);
  });

  it('bounces off the side it hits', () => {
    const s = fresh();
    s.bricks = [brick(100, 100, { solid: true })];
    // Coming from the left at mid-height: hits the left face.
    const side = { x: 94, y: 102, vx: 120, vy: 10, stuck: false };
    moveBall(s, side, 4, 0.3, []);
    expect(side.vx).toBeLessThan(0);
    expect(side.vy).toBeGreaterThan(0);
    // Coming from above: hits the top face.
    const top = { x: 108, y: 94, vx: 10, vy: 120, stuck: false };
    moveBall(s, top, 0.3, 4, []);
    expect(top.vy).toBeLessThan(0);
    expect(top.vx).toBeGreaterThan(0);
  });

  it('two-hit bricks need two hits and unbreakable ones never break', () => {
    const s = fresh();
    s.bricks = [brick(100, 100, { hp: 2 }), brick(150, 100, { solid: true })];
    for (const x of [108, 108, 158, 158]) moveBall(s, { x, y: 112, vx: 0, vy: -100 }, 0, -6, []);
    expect(s.bricks[0].dead).toBe(true);
    expect(s.bricks[1].dead).toBeUndefined();
  });

  it('power-up timers run out', () => {
    const s = fresh();
    s.wide = WIDE_TIME;
    s.slow = SLOW_TIME;
    step(s, makeFrame(), DT);
    expect(s.paddle.w).toBe(WIDE_W);
    for (let t = 0; t < 16 / DT; t++) step(s, makeFrame(), DT);
    expect(s.wide).toBe(0);
    expect(s.slow).toBe(0);
    expect(s.paddle.w).toBe(PADDLE_W);
  });

  it('advances to the next layout with a bonus, and speeds up after the fifth', () => {
    const s = fresh();
    s.bricks = s.bricks.filter((b) => b.solid);
    s.score = 0;
    const ev = step(s, makeFrame(), DT);
    expect(s.level).toBe(1);
    expect(s.score).toBe(100);
    expect(ev).toContainEqual({ type: 'trophy', id: 'breakout-clean' });
    expect(levelSpeed(LAYOUTS.length)).toBeCloseTo(levelSpeed(0) * 1.15);
  });

  it('loses a life when the ball falls, and ends after the last one', () => {
    const s = fresh();
    s.lives = 1;
    s.balls = [{ x: 100, y: 330, vx: 0, vy: 100, stuck: false }];
    const ev = step(s, makeFrame(), DT);
    expect(s.over).toBe(true);
    expect(ev.find((e) => e.type === 'over')).toBeTruthy();
  });

  it('launches the ball with space', () => {
    const s = fresh();
    step(s, makeFrame({ pressed: { a: true } }), DT);
    expect(s.balls[0].stuck).toBe(false);
    expect(s.balls[0].vy).toBeLessThan(0);
    expect(s.balls[0].x).toBeGreaterThan(0);
    expect(BALL).toBe(4);
  });
});
