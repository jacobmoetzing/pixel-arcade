import { useState } from 'react';
import { playSound } from '../engine/audio.js';
import { store, useStore } from '../platform/store.js';

const TOUCH_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
];

function Toggle({ id, label, hint, checked, onChange }) {
  return (
    <div className="setting">
      <label htmlFor={id} className="setting-label">
        {label}
        {hint && <span className="setting-hint">{hint}</span>}
      </label>
      <input id={id} type="checkbox" className="toggle" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  );
}

/** Sound, display and data settings. `compact` hides data reset (used in the pause menu). */
export default function Settings({ compact = false }) {
  const settings = useStore((s) => s.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const update = (patch) => store.updateSettings(patch);

  return (
    <div className="settings">
      <div className="setting">
        <label htmlFor="set-volume" className="setting-label">
          Volume
        </label>
        <input
          id="set-volume"
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={settings.volume}
          onChange={(e) => update({ volume: Number(e.target.value) })}
          onPointerUp={() => playSound('blip')}
          onKeyUp={() => playSound('blip')}
        />
      </div>
      <Toggle id="set-mute" label="Mute" checked={settings.muted} onChange={(muted) => update({ muted })} />
      <Toggle
        id="set-shake"
        label="Screen shake"
        hint="Off by default if your system asks for reduced motion."
        checked={settings.shake}
        onChange={(shake) => update({ shake })}
      />
      <Toggle id="set-scan" label="Scanlines" hint="A CRT-style line overlay." checked={settings.scanlines} onChange={(scanlines) => update({ scanlines })} />
      <div className="setting">
        <span className="setting-label" id="touch-label">
          Touch buttons
          <span className="setting-hint">Auto shows them on touch screens.</span>
        </span>
        <fieldset className="segmented" aria-labelledby="touch-label">
          {TOUCH_OPTIONS.map((o) => (
            <label key={o.id}>
              <input type="radio" name="touch" value={o.id} checked={settings.touch === o.id} onChange={() => update({ touch: o.id })} />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
      </div>
      {!compact && (
        <div className="setting">
          <span className="setting-label">
            Saved data
            <span className="setting-hint">
              {resetDone ? 'All scores, trophies and settings were cleared.' : 'Best scores, trophies, Beam progress and settings.'}
            </span>
          </span>
          {confirmReset ? (
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() => {
                  store.reset();
                  setConfirmReset(false);
                  setResetDone(true);
                }}
              >
                Yes, erase
              </button>
              <button type="button" className="btn btn-small" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-small" onClick={() => setConfirmReset(true)}>
              Reset data
            </button>
          )}
        </div>
      )}
    </div>
  );
}
