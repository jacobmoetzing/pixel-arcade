import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { createRunner } from '../engine/runner.js';
import { store } from '../platform/store.js';

/**
 * Mounts a game module on a canvas, scaled by whole device pixels so it stays
 * sharp. The runner stops and removes its listeners on unmount.
 */
export default function GameHost({ id, game, mode, swipe, onEvents, onHud, onRunner, label, children }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState(null);

  const handleEvents = useEffectEvent((events) => onEvents(events));
  const handleHud = useEffectEvent((items) => onHud(items));
  const handleRunner = useEffectEvent((runner) => onRunner(runner));

  useEffect(() => {
    const runner = createRunner({
      canvas: canvasRef.current,
      game,
      swipe,
      options: () => ({ mode, saved: store.get().gameData[id] }),
      onEvents: (events) => handleEvents(events),
      onHud: (items) => handleHud(items),
      shake: () => store.get().settings.shake,
    });
    handleRunner(runner);
    return () => {
      runner.destroy();
      handleRunner(null);
    };
  }, [id, game, mode, swipe]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const style = getComputedStyle(el);
      const aw = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const ah = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const raw = Math.min((aw * dpr) / game.width, (ah * dpr) / game.height);
      const scale = raw >= 1 ? Math.floor(raw) : Math.max(raw, 0.1);
      setSize({ w: (game.width * scale) / dpr, h: (game.height * scale) / dpr });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [game]);

  return (
    <div className="stage" ref={stageRef} tabIndex={-1} data-testid="stage">
      <div className="screen px-border" style={size ? { width: size.w, height: size.h } : undefined}>
        <canvas ref={canvasRef} role="img" aria-label={label} style={size ? { width: size.w, height: size.h } : undefined} />
      </div>
      {children}
    </div>
  );
}
