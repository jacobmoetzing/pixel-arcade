import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import {
  ALL, cellsOf, clearLines, COLS, createState, deal, emptyWell, FIVE_LEVEL, fits, hardDrop, LOCK_DELAY, ROWS, shapeCells, SHAPES, SMALL, spawn, step, tryRotate,
} from './logic.js';

const DT = 1 / 60;
const fresh = (seed = 5) => createState({ rng: createRng(seed) });

describe('stackfall', () => {
  it('has 12 shapes: 2 of three cells, 5 of four and 5 of five', () => {
    const sizes = Object.keys(SHAPES).map((n) => shapeCells(n, 0).length);
    expect(sizes.filter((n) => n === 3)).toHaveLength(2);
    expect(sizes.filter((n) => n === 4)).toHaveLength(5);
    expect(sizes.filter((n) => n === 5)).toHaveLength(5);
  });

  it('rotating four times returns to the start', () => {
    for (const name of ALL) {
      const key = (cells) => cells.map((c) => `${c.x},${c.y}`).sort().join(' ');
      expect(key(shapeCells(name, 4))).toBe(key(shapeCells(name, 0)));
    }
  });

  it('kicks away from the wall when rotating next to it', () => {
    const s = fresh();
    s.piece = { name: 'I4', rot: 1, x: 0, y: 5 };
    // Vertical I at the far left: its cells sit in column 2 of its box.
    s.piece.x = -2;
    expect(fits(s.well, s.piece)).toBe(true);
    expect(tryRotate(s, 1)).toBe(true);
    expect(cellsOf(s.piece).every((c) => c.x >= 0 && c.x < COLS)).toBe(true);

    s.piece = { name: 'I4', rot: 1, x: COLS - 3, y: 5 };
    expect(fits(s.well, s.piece)).toBe(true);
    expect(tryRotate(s, 1)).toBe(true);
    expect(cellsOf(s.piece).every((c) => c.x >= 0 && c.x < COLS)).toBe(true);
  });

  it('clears full lines and drops the rows above', () => {
    const well = emptyWell();
    well[ROWS - 1].fill('x');
    well[ROWS - 2].fill('x');
    well[ROWS - 3][0] = 'y';
    expect(clearLines(well)).toHaveLength(2);
    expect(well[ROWS - 1][0]).toBe('y');
    expect(well[ROWS - 1][1]).toBeNull();
  });

  it('scores line clears by level', () => {
    const s = fresh();
    s.level = 2;
    for (let y = ROWS - 4; y < ROWS; y++) for (let x = 0; x < COLS; x++) s.well[y][x] = x === 0 ? null : 'x';
    s.piece = { name: 'I4', rot: 1, x: -2, y: 0 };
    const ev = [];
    hardDrop(s, ev);
    expect(s.lines).toBe(4);
    expect(ev).toContainEqual({ type: 'trophy', id: 'stack-4' });
    expect(s.score).toBe(800 * 2 + (ROWS - 4) * 2);
  });

  it('ends when a new piece has no room', () => {
    const s = fresh();
    for (let y = 0; y < 3; y++) for (let x = 0; x < COLS; x++) s.well[y][x] = x === COLS - 1 ? null : 'x';
    expect(spawn(s, 'O4')).toBe(false);
  });

  it('locks a landed piece after the lock delay, and the game ends on a full well', () => {
    const s = fresh();
    for (let y = 2; y < ROWS; y++) for (let x = 0; x < COLS; x++) s.well[y][x] = x === COLS - 1 ? null : 'x';
    s.piece = { name: 'O4', rot: 0, x: 5, y: 0 };
    let over = null;
    for (let t = 0; t < (LOCK_DELAY + 0.1) / DT && !over; t++) over = step(s, makeFrame(), DT).find((e) => e.type === 'over');
    expect(over).toBeTruthy();
    expect(s.over).toBe(true);
  });

  it('deals every shape once per set, and five-cell shapes only from level 3', () => {
    const s = fresh(9);
    s.bag = [];
    s.dealt = [];
    for (let i = 0; i < SMALL.length; i++) deal(s);
    expect([...s.dealt].sort()).toEqual([...SMALL].sort());

    s.level = FIVE_LEVEL;
    s.bag = [];
    s.dealt = [];
    for (let i = 0; i < ALL.length; i++) deal(s);
    expect([...s.dealt].sort()).toEqual([...ALL].sort());
  });
});
