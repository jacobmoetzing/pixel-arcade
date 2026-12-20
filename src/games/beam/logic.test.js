import { makeFrame } from '../../engine/input.js';
import { createRng } from '../../engine/rng.js';
import { parseLevel, reflect, solve, starsFor, trace } from './board.js';
import { LEVELS } from './levels.js';
import { BOARD_X, BOARD_Y, CELL, createState, startLevel, step, turn, undo, unlockedCount } from './logic.js';

const DT = 1 / 60;
const board = (rows) => parseLevel(rows.join('\n'));

describe('beam board', () => {
  it('reflects off / and \\ mirrors', () => {
    // 0 right, 1 down, 2 left, 3 up
    expect(reflect(0, true)).toBe(3);
    expect(reflect(3, true)).toBe(0);
    expect(reflect(2, true)).toBe(1);
    expect(reflect(0, false)).toBe(1);
    expect(reflect(2, false)).toBe(3);
  });

  it('follows a beam through mirrors to a crystal', () => {
    const b = board(['>..\\....', '........', '...C....', '........', '........', '........', '........', '........']);
    expect(trace(b, []).solved).toBe(true);
  });

  it('walls stop the beam', () => {
    const b = board(['>.#C....', '........', '........', '........', '........', '........', '........', '........']);
    expect(trace(b, []).solved).toBe(false);
  });

  it('splitters send the beam both ways', () => {
    const b = board(['>..T..C.', '........', '........', '...C....', '........', '........', '........', '........']);
    const t = trace(b, []);
    expect(t.lit.size).toBe(2);
    expect(t.solved).toBe(true);
  });

  it('portals carry the beam to their twin, keeping its direction', () => {
    const b = board(['>.1.....', '........', '........', '........', '....1.C.', '........', '........', '........']);
    expect(trace(b, []).solved).toBe(true);
  });

  it('a beam that loops back on itself ends instead of freezing', () => {
    // A square of fixed mirrors, fed through a splitter: the beam circles forever.
    const b = board(['........', './..\\...', '........', '........', '.T../...', '........', '........', '.^......']);
    const t = trace(b, []);
    expect(t.segs.length).toBeLessThan(500);
  });

  it('star ratings: 3 at or under par, 2 within 3 over, otherwise 1', () => {
    expect(starsFor(4, 4)).toBe(3);
    expect(starsFor(7, 4)).toBe(2);
    expect(starsFor(8, 4)).toBe(1);
  });

  it.each(LEVELS.map((l, i) => [i + 1, l]))('level %i can be solved, and its par is the true minimum', (_n, level) => {
    const b = parseLevel(level.map);
    expect(trace(b, b.start).solved).toBe(false);
    const { moves } = solve(b);
    expect(Number.isFinite(moves)).toBe(true);
    expect(level.target).toBe(moves);
  });

  it('introduces splitters at level 8 and portals at level 14', () => {
    const has = (i, chars) => [...LEVELS[i].map].some((c) => chars.includes(c));
    for (let i = 0; i < 7; i++) expect(has(i, 'STst')).toBe(false);
    for (let i = 0; i < 13; i++) expect(has(i, '12')).toBe(false);
    expect(has(7, 'STst')).toBe(true);
    expect(has(13, '12')).toBe(true);
  });
});

describe('beam game', () => {
  const fresh = (saved) => createState({ rng: createRng(1), options: { saved } });

  it('unlocks levels in order and reads saved stars', () => {
    expect(unlockedCount(Array(20).fill(0))).toBe(1);
    const s = fresh({ stars: [3, 2, 0] });
    expect(s.sel).toBe(2);
    expect(fresh({ stars: 'junk' }).stars).toEqual(Array(20).fill(0));
  });

  it('solving level 1 in one tap earns 3 stars and saves them', () => {
    const s = fresh();
    startLevel(s, 0);
    const k = 0;
    const ev = [];
    turn(s, k, ev);
    expect(s.screen).toBe('clear');
    expect(s.earned).toBe(3);
    expect(ev).toContainEqual({ type: 'save', data: { stars: [3, ...Array(19).fill(0)] } });
    expect(ev).toContainEqual({ type: 'record', score: 3 });
  });

  it('undo turns the piece back and takes back the move', () => {
    const s = fresh();
    startLevel(s, 2);
    const before = [...s.orient];
    turn(s, 0, []);
    undo(s, []);
    expect(s.orient).toEqual(before);
    expect(s.moves).toBe(0);
  });

  it('tapping a turnable mirror on the board turns it', () => {
    const s = fresh();
    step(s, makeFrame({ pressed: { a: true } }), DT); // open level 1
    expect(s.screen).toBe('play');
    const i = s.board.turnable[0];
    const x = BOARD_X + (i % 8) * CELL + 5;
    const y = BOARD_Y + Math.floor(i / 8) * CELL + 5;
    step(s, makeFrame({ pointer: { pressed: true, x, y } }), DT);
    expect(s.moves).toBe(1);
  });
});
