import { useState } from 'react';
import { Link } from 'react-router';
import { trophyById } from '../platform/achievements.js';
import Settings from './Settings.jsx';

function ControlsList({ meta, touch }) {
  const rows = touch ? meta.touchHelp : meta.keys;
  return (
    <dl className="controls-list">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
      <div style={{ display: 'contents' }}>
        <dt>{touch ? 'II button' : 'P / Esc'}</dt>
        <dd>Pause</dd>
      </div>
      {!touch && meta.restartKey !== false && (
        <div style={{ display: 'contents' }}>
          <dt>R</dt>
          <dd>Restart</dd>
        </div>
      )}
    </dl>
  );
}

/** Shown before a run: mode choice and, until the first run, the controls. */
export function ReadyPanel({ meta, mode, onMode, onStart, touch, firstTime, best }) {
  const [showControls, setShowControls] = useState(firstTime);
  return (
    <div className="panel px-border" role="dialog" aria-labelledby="ready-title">
      <h2 id="ready-title">{meta.title}</h2>
      <p className="goal">{meta.goal}</p>
      {meta.modes && (
        <fieldset className="segmented" aria-label="Mode">
          {meta.modes.map((m) => (
            <label key={m.id}>
              <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => onMode(m.id)} />
              <span>{m.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {showControls ? (
        <ControlsList meta={meta} touch={touch} />
      ) : (
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowControls(true)}>
          Show controls
        </button>
      )}
      {best !== undefined && (
        <p className="hint-small">
          Your best {meta.scoreLabel.toLowerCase()}: {best}
        </p>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={onStart} autoFocus>
          {touch ? 'Tap to start' : 'Start'}
        </button>
      </div>
      {!touch && <p className="hint-small">Press Enter to start.</p>}
    </div>
  );
}

export function PauseMenu({ meta, onResume, onRestart, touch }) {
  const [view, setView] = useState('menu');
  return (
    <div className="panel px-border" role="dialog" aria-labelledby="pause-title">
      <h2 id="pause-title">Paused</h2>
      {view === 'menu' && (
        <>
          <div className="btn-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <button type="button" className="btn btn-primary" onClick={onResume} autoFocus>
              Resume
            </button>
            <button type="button" className="btn" onClick={onRestart}>
              Restart
            </button>
            <button type="button" className="btn" onClick={() => setView('controls')}>
              Controls
            </button>
            <button type="button" className="btn" onClick={() => setView('settings')}>
              Settings
            </button>
            <Link to="/" className="btn btn-ghost">
              Quit to menu
            </Link>
          </div>
        </>
      )}
      {view === 'controls' && <ControlsList meta={meta} touch={touch} />}
      {view === 'settings' && <Settings compact />}
      {view !== 'menu' && (
        <div className="btn-row">
          <button type="button" className="btn btn-small" onClick={() => setView('menu')} autoFocus>
            Back
          </button>
        </div>
      )}
    </div>
  );
}

export function GameOver({ meta, result, onRestart }) {
  const { score, note, isNewBest, best, prev, trophies } = result;
  return (
    <div className="panel px-border" role="dialog" aria-labelledby="over-title">
      <h2 id="over-title">Game over</h2>
      {note && <p className="goal">{note}</p>}
      <p className="hint-small">{meta.scoreLabel}</p>
      <p className="big-score" role="status">
        <span className="sr-only">Final {meta.scoreLabel.toLowerCase()}: </span>
        {score}
        {isNewBest && <span className="sr-only">. New best!</span>}
      </p>
      {isNewBest ? (
        <p className="new-best" aria-hidden="true">
          {prev === undefined ? 'First record!' : 'New best!'}
        </p>
      ) : (
        <p className="hint-small">Best: {best}</p>
      )}
      {trophies.length > 0 && (
        <ul className="earned" aria-label="Trophies earned">
          {trophies.map((t) => (
            <li key={t}>★ {trophyById[t]?.title}</li>
          ))}
        </ul>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={onRestart} autoFocus>
          Play again
        </button>
        <Link to="/" className="btn">
          Menu
        </Link>
      </div>
    </div>
  );
}
