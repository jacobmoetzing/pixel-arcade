import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { bonusValue, COLS, createState, DIRS, freeCell, queueTurn, step } from './logic.js';

const fresh = (seed = 1) => createState({ rng: createRng(seed) });
/** Step exactly one move. */
const move = (s, input = makeFrame()) => step(s, input, 1 / s.speed + 1e-6);

describe('snake', () => {
  it('wraps around the walls', () => {
    const s = fresh();
    s.food = { x: 0, y: 0 };
    s.snake = [{ x: COLS - 1, y: 5 }, { x: COLS - 2, y: 5 }, { x: COLS - 3, y: 5 }, { x: COLS - 4, y: 5 }];
    move(s);
    expect(s.snake[0]).toEqual({ x: 0, y: 5 });
    expect(s.over).toBe(false);
  });

  it('ignores a turn straight back into the body', () => {
    const s = fresh();
    expect(queueTurn(s, 'left')).toBe(false);
    move(s, makeFrame({ pressed: { left: true } }));
    expect(s.dir).toBe(DIRS.right);
    expect(s.over).toBe(false);
  });

  it('queues two quick turns so neither is lost', () => {
    const s = fresh();
    s.food = { x: 0, y: 0 };
    const head = s.snake[0];
    expect(queueTurn(s, 'up')).toBe(true);
    expect(queueTurn(s, 'left')).toBe(true);
    expect(queueTurn(s, 'down')).toBe(false); // queue is full
    move(s);
    expect(s.snake[0]).toEqual({ x: head.x, y: head.y - 1 });
    move(s);
    expect(s.snake[0]).toEqual({ x: head.x - 1, y: head.y - 1 });
  });

  it('a reversal relative to the queued turn is ignored, not to the current direction', () => {
    const s = fresh();
    queueTurn(s, 'up');
    expect(queueTurn(s, 'down')).toBe(false);
    expect(queueTurn(s, 'left')).toBe(true);
  });

  it('never spawns food on the snake', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = fresh(seed);
      // Fill most of the board with snake.
      s.snake = [];
      for (let i = 0; i < COLS * COLS - 3; i++) s.snake.push({ x: i % COLS, y: Math.floor(i / COLS) });
      s.food = null;
      const c = freeCell(s);
      expect(s.snake.some((p) => p.x === c.x && p.y === c.y)).toBe(false);
    }
  });

  it('eats food, grows, scores and speeds up', () => {
    const s = fresh();
    const head = s.snake[0];
    s.food = { x: head.x + 1, y: head.y };
    move(s);
    expect(s.score).toBe(10);
    move(s);
    expect(s.snake.length).toBe(5);
    expect(s.speed).toBeCloseTo(8.25);
  });

  it('ends when the snake runs into itself', () => {
    const s = fresh();
    s.food = { x: 0, y: 0 };
    s.snake = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }];
    s.dir = DIRS.down;
    const ev = move(s);
    expect(s.over).toBe(true);
    expect(ev.find((e) => e.type === 'over')).toBeTruthy();
  });

  it('bonus fruit is worth 50 fresh and 10 when it runs out', () => {
    expect(bonusValue(5)).toBe(50);
    expect(bonusValue(0)).toBe(10);
  });
});
