export const STEP = 1 / 60;
const MAX_FRAME = 0.25;

/**
 * Fixed-step game loop: `update(dt)` runs at 60 Hz whatever the screen's
 * refresh rate, `render(alpha)` once per animation frame.
 */
export function createLoop({ update, render, now = () => performance.now() / 1000 }) {
  let raf = 0;
  let last = 0;
  let acc = 0;
  let running = false;

  const frame = () => {
    if (!running) return;
    const t = now();
    acc += Math.min(MAX_FRAME, t - last);
    last = t;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    render(acc / STEP);
    raf = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      last = now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
