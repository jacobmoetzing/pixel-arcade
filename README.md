# Pixel Arcade

Ten retro pixel games in the browser, built with React and a small canvas engine. It works with a keyboard, a mouse or a touch screen. Scores, trophies, settings and Beam progress are saved in the browser. There is no server.

| # | Game | Kind | Best score |
|---|---|---|---|
| 1 | Pong | Classic, vs computer (3 levels) or 2 players | Longest rally |
| 2 | Snake | Classic, walls wrap | Points |
| 3 | Breakout | Classic, 5 layouts and power-ups | Points |
| 4 | Stackfall | Falling blocks with 3-, 4- and 5-cell pieces | Points |
| 5 | Sky Hop | One-button flyer with wind and fuel cans | Gaps passed |
| 6 | Orbit | Slingshot between planets | Planets |
| 7 | Echo | Every orb adds a ghost that replays your path | Orbs |
| 8 | Chroma Gate | Match your colour (and shape) to each gate | Gates |
| 9 | Beam | 20 laser puzzles with mirrors, splitters and portals | Stars |
| 10 | Tether | Swing from hook to hook over spikes | Metres |

## Run it

Requires Node 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Rules tests for every game, saved-data tests, and a 60-second random-input run of every game |
| `npm run lint` | ESLint |
| `npm run build` | Static site in `dist/` |
| `npm run preview` | Serves `dist/` |
| `npm run smoke` | Opens every game in your installed Chrome (or Edge) at desktop and phone size, plays it, and fails on console errors. Screenshots go to `smoke-output/`. Add `-- --preview` to test the built site (run `npm run build` first), or name games to test only those: `npm run smoke -- pong beam` |

The build uses relative paths and hash routes (`#/play/snake`), so `dist/` works from any static host or subfolder without server setup.

## Controls

Every game shows its controls before the first run. These work everywhere:

- **P** or **Esc**: pause (the game also pauses when the tab loses focus)
- **R**: restart (in Beam, R resets the current level instead)
- On touch screens, the **II** button pauses. Games that need buttons show them under the screen. Touch buttons can be forced on or off in Settings.

## How it is built

```
src/
  engine/      loop (fixed 60 steps/s), input, runner, audio (synthesised), bitmap font, drawing, particles, seeded rng
  games/
    registry.js        title, colours, controls help and a lazy loader for each game
    covers.js          cartridge art for the home screen
    <game>/            logic.js  render.js  index.js  logic.test.js
    allGames.test.js   runs every registered game with random input
  platform/    store.js (saved data), achievements.js (20 trophies)
  components/  GameHost, TouchControls, Panels (ready, pause, game over), Settings, ...
  pages/       Home, Play, Trophies, Settings
  styles/      tokens.css (palette), global.css
scripts/smoke.mjs      browser smoke test
```

React draws the menus, the score bar and the dialogs. Each game runs on its own canvas, outside React's render cycle. React hears only about events such as sounds, trophies and game over.

### The game contract

A game is a plain object:

```js
export default {
  width, height,                    // resolution in game pixels
  createState({ rng, options }),    // -> state. options: { mode, saved }
  step(state, input, dt),           // -> list of events; dt is always 1/60
  draw(ctx, state),                 // reads state, never changes it
  hud(state),                       // optional: [{ label, value }] for the score bar
};
```

`input` has `held`, `pressed` and `released` flags for `left right up down a b`, plus `pointer`, `pointers` and the raw `keyPressed` codes. Keyboard, mouse, touch and on-screen buttons all arrive in this same form.

Events a game can return:

| Event | Effect |
|---|---|
| `{ type: 'sfx', name }` | Plays a sound from `engine/audio.js` |
| `{ type: 'over', score, note }` | Ends the run, records the score and shows the game-over panel |
| `{ type: 'trophy', id }` | Unlocks a trophy from `platform/achievements.js` |
| `{ type: 'save', data }` | Stores game data; it comes back as `options.saved` |
| `{ type: 'record', score }` | Records a best score without ending the run (Beam uses this) |

A game can also set `state.shake` (pixels), which the runner applies when screen shake is on.

### Adding an 11th game

1. Create `src/games/<id>/` with `logic.js`, `render.js`, `index.js` (the object above) and `logic.test.js`.
2. Add an entry to `GAMES` in `src/games/registry.js`: `id`, `title`, `tagline`, `color`, `scoreLabel`, `keys`, `touchHelp`, `goal` and `load: () => import('./<id>/index.js')`. Optional fields: `modes` and `defaultMode`; `touch: { swipe }` or `touch: { buttons, dpad }`; and `restartKey: false` if the game uses R itself.
3. Add cover art to `COVERS` in `src/games/covers.js` (64×40).
4. Add two trophies for it in `src/platform/achievements.js`.
5. Add the id to `GAMES` in `scripts/smoke.mjs`.

`allGames.test.js` picks up the new game automatically and expects it to have two trophies.

## Saved data

Everything is kept in one `localStorage` entry, `pixel-arcade:v1`. Damaged or hand-edited data is cleaned on load, and if storage is blocked (some private browsing modes), the arcade still works for the session. **Settings → Reset data** clears it.

## Beam levels

Levels are in `src/games/beam/levels.js` (legend in `board.js`). Each tap swaps a mirror between `/` and `\`. The solver therefore tries every set of pieces to turn and keeps the smallest set that lights all crystals. The tests check that every level can be solved and that its `target` (par) is the true minimum. After editing a level, run `npm test` and set `target` to the number the failing test reports.
