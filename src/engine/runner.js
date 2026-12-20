import { Input } from './input.js';
import { createLoop } from './loop.js';
import { P } from './palette.js';
import { createRng } from './rng.js';

const newSeed = () => (Math.random() * 2 ** 32) >>> 0;

/**
 * Runs one game module on a canvas, outside React. The game only steps while
 * `active`; it keeps drawing otherwise, so pause and menu screens show it.
 *
 * game:     { width, height, createState, step, draw, hud? }
 * onEvents: receives the event list of every step that produced one
 * onHud:    receives game.hud(state) whenever it changes
 * shake:    () => boolean, whether screen shake is allowed
 */
export function createRunner({ canvas, game, options = {}, swipe = false, onEvents, onHud, shake = () => true }) {
  const ctx = canvas.getContext('2d');
  canvas.width = game.width;
  canvas.height = game.height;
  ctx.imageSmoothingEnabled = false;

  const input = new Input();
  const detachCanvas = input.attachCanvas(canvas, { w: game.width, h: game.height }, { swipe });
  let detachKeys = null;
  let active = false;
  let state = null;
  let hudKey = '';

  const reset = (seed = newSeed()) => {
    // A function lets each restart see fresh options, such as saved progress.
    const opts = typeof options === 'function' ? options() : options;
    state = game.createState({ rng: createRng(seed), options: opts });
    hudKey = '';
  };

  const render = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const amount = active && shake() ? state.shake ?? 0 : 0;
    if (amount >= 0.5) {
      ctx.fillStyle = P.ink;
      ctx.fillRect(0, 0, game.width, game.height);
      ctx.translate(Math.round((Math.random() * 2 - 1) * amount), Math.round((Math.random() * 2 - 1) * amount));
    }
    game.draw(ctx, state);
    if (onHud && game.hud) {
      const items = game.hud(state);
      const key = JSON.stringify(items);
      if (key !== hudKey) {
        hudKey = key;
        onHud(items);
      }
    }
  };

  const loop = createLoop({
    update(dt) {
      if (!active) return;
      const events = game.step(state, input.snapshot(), dt);
      if (events?.length) onEvents?.(events);
    },
    render,
  });

  reset();
  loop.start();

  return {
    input,
    get state() {
      return state;
    },
    restart(seed) {
      reset(seed);
      input.releaseAll();
      input.clearPressed();
    },
    setActive(on) {
      if (on === active) return;
      active = on;
      input.releaseAll();
      input.clearPressed();
      if (on) detachKeys = input.attachKeyboard(window);
      else {
        detachKeys?.();
        detachKeys = null;
      }
    },
    destroy() {
      loop.stop();
      detachKeys?.();
      detachCanvas();
    },
  };
}
