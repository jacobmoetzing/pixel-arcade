import { useState } from 'react';

// 8x8 pixel icons.
const ICONS = {
  left: ['...##...', '..##....', '.##.....', '########', '########', '.##.....', '..##....', '...##...'],
  up: ['...##...', '..####..', '.######.', '##.##.##', '#..##..#', '...##...', '...##...', '...##...'],
  rotate: ['..####..', '.##..##.', '##....##', '##......', '##...#..', '.##..##.', '..#####.', '.....##.'],
};
ICONS.right = ICONS.left.map((r) => [...r].reverse().join(''));
ICONS.down = [...ICONS.up].reverse();

function Icon({ name }) {
  const rows = ICONS[name];
  return (
    <svg viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)))}
    </svg>
  );
}

function TouchButton({ input, button }) {
  const [down, setDown] = useState(false);
  const release = () => {
    setDown(false);
    input?.virtualUp(button.action);
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      className={`touch-btn${down ? ' down' : ''}`}
      data-action={button.action}
      aria-label={button.label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDown(true);
        input?.virtualDown(button.action);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {button.icon ? <Icon name={button.icon} /> : button.text}
    </button>
  );
}

/** On-screen buttons for games that need more than the canvas itself. */
export default function TouchControls({ input, layout }) {
  if (!layout?.buttons) return null;
  return (
    <div className="touch" aria-label="Touch controls">
      <div className={layout.dpad ? 'dpad' : 'btn-row'}>
        {layout.buttons.map((b) => (
          <TouchButton key={b.action} input={input} button={b} />
        ))}
      </div>
    </div>
  );
}
