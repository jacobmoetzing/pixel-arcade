import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { playSound } from '../engine/audio.js';
import { gameById } from '../games/registry.js';
import { trophyById } from '../platform/achievements.js';
import { store, useStore } from '../platform/store.js';
import { useMediaQuery } from '../platform/useMediaQuery.js';
import GameHost from '../components/GameHost.jsx';
import { GameOver, PauseMenu, ReadyPanel } from '../components/Panels.jsx';
import TouchControls from '../components/TouchControls.jsx';
import NotFound from './NotFound.jsx';

const OVER_DELAY = 900; // ms between the final hit and the game-over panel

export default function Play() {
  const { id } = useParams();
  const meta = gameById[id];
  if (!meta) return <NotFound />;
  return <PlayGame key={id} meta={meta} />;
}

function PlayGame({ meta }) {
  const [game, setGame] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [runner, setRunner] = useState(null);
  const [phase, setPhase] = useState('ready'); // ready | playing | paused | over
  const [hud, setHud] = useState([]);
  const [result, setResult] = useState(null);
  const [toasts, setToasts] = useState([]);
  const ending = useRef(false);
  const endTimer = useRef(0);
  const runTrophies = useRef([]);

  const savedMode = useStore((s) => s.modes[meta.id]);
  const firstTime = useStore((s) => !s.seenHint[meta.id]);
  const best = useStore((s) => s.best[meta.id]);
  const touchSetting = useStore((s) => s.settings.touch);
  const coarse = useMediaQuery('(pointer: coarse)');
  const touch = touchSetting === 'on' || (touchSetting === 'auto' && coarse);
  const mode = meta.modes ? (meta.modes.some((m) => m.id === savedMode) ? savedMode : meta.defaultMode ?? meta.modes[0].id) : undefined;

  useEffect(() => {
    let live = true;
    meta.load().then(
      (m) => live && setGame(m.default),
      () => live && setLoadError(true),
    );
    document.title = `${meta.title} · Pixel Arcade`;
    return () => {
      live = false;
      document.title = 'Pixel Arcade';
    };
  }, [meta]);

  useEffect(() => () => clearTimeout(endTimer.current), []);

  // Step the game only while playing, and count the time spent.
  useEffect(() => {
    if (!runner) return;
    const on = phase === 'playing';
    runner.setActive(on);
    if (!on) return;
    const t0 = performance.now();
    return () => store.addTime(meta.id, (performance.now() - t0) / 1000);
  }, [runner, phase, meta.id]);

  const toast = useCallback((trophyId) => {
    const key = `${trophyId}-${Date.now()}`;
    setToasts((t) => [...t, { key, trophyId }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), 3500);
  }, []);

  const start = () => {
    clearTimeout(endTimer.current);
    ending.current = false;
    runTrophies.current = [];
    store.markPlayed(meta.id);
    store.markHintSeen(meta.id);
    setResult(null);
    setPhase('playing');
    // Keep Space and arrows away from the buttons that just disappeared.
    document.activeElement?.blur?.();
  };

  const restart = () => {
    runner?.restart();
    start();
  };

  const pause = () => {
    if (phase === 'playing' && !ending.current) setPhase('paused');
  };

  const onEvents = (events) => {
    for (const e of events) {
      if (e.type === 'sfx') playSound(e.name);
      else if (e.type === 'trophy') {
        if (store.unlock(e.id)) {
          runTrophies.current.push(e.id);
          toast(e.id);
        }
      } else if (e.type === 'save') store.setGameData(meta.id, e.data);
      else if (e.type === 'record') store.recordRun(meta.id, e.score);
      else if (e.type === 'over' && !ending.current) {
        ending.current = true;
        const record = store.recordRun(meta.id, e.score);
        endTimer.current = setTimeout(() => {
          ending.current = false;
          setResult({ score: e.score, note: e.note, ...record, trophies: [...runTrophies.current] });
          setPhase('over');
        }, OVER_DELAY);
      }
    }
  };

  const onKey = useEffectEvent((e) => {
    if (e.target instanceof HTMLElement && e.target.matches('input, select, textarea')) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (phase === 'playing') pause();
      else if (phase === 'paused') setPhase('playing');
      else return;
      e.preventDefault();
    } else if (e.code === 'KeyR' && meta.restartKey !== false && phase !== 'ready' && !e.repeat) {
      restart();
    }
  });

  const onHidden = useEffectEvent(() => pause());

  useEffect(() => {
    const key = (e) => onKey(e);
    const hidden = () => document.hidden && onHidden();
    const blur = () => onHidden();
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('blur', blur);
    };
  }, []);

  if (loadError) {
    return (
      <main className="page center-page">
        <div>
          <h1>Couldn’t load {meta.title}</h1>
          <p className="lede">Check your connection and try again.</p>
          <Link to="/" className="btn">
            Back to games
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="play" style={{ '--accent': meta.color }}>
      <div className="play-bar">
        <Link to="/" className="btn btn-ghost btn-small" aria-label="Back to games">
          ◀
        </Link>
        <h1 className="play-title">{meta.title}</h1>
        <ul className="hud" aria-label="Score">
          {hud.map((item) => (
            <li key={item.label}>
              <span>{item.label}</span>
              <b>{item.value}</b>
            </li>
          ))}
          {best !== undefined && (
            <li>
              <span>Best</span>
              <b>{best}</b>
            </li>
          )}
        </ul>
        <button
          type="button"
          className="btn btn-small"
          aria-label="Pause"
          onClick={() => (phase === 'paused' ? setPhase('playing') : pause())}
          disabled={phase !== 'playing' && phase !== 'paused'}
        >
          II
        </button>
      </div>

      {game ? (
        <GameHost
          id={meta.id}
          game={game}
          mode={mode}
          swipe={!!meta.touch?.swipe}
          onEvents={onEvents}
          onHud={setHud}
          onRunner={setRunner}
          label={`${meta.title} game screen`}
        >
          {phase === 'ready' && (
            <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && start()}>
              <ReadyPanel
                meta={meta}
                mode={mode}
                onMode={(m) => store.setMode(meta.id, m)}
                onStart={start}
                touch={touch}
                firstTime={firstTime}
                best={best}
              />
            </div>
          )}
          {phase === 'paused' && (
            <div className="overlay">
              <PauseMenu meta={meta} touch={touch} onResume={() => setPhase('playing')} onRestart={restart} />
            </div>
          )}
          {phase === 'over' && result && (
            <div className="overlay">
              <GameOver meta={meta} result={result} onRestart={restart} />
            </div>
          )}
        </GameHost>
      ) : (
        <div className="stage">
          <p className="lede" role="status">
            Loading {meta.title}…
          </p>
        </div>
      )}

      {touch && <TouchControls input={runner?.input} layout={meta.touch} />}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.key} className="toast px-border">
            <span aria-hidden="true">★</span>
            <div>
              <b>Trophy unlocked</b>
              {trophyById[t.trophyId]?.title}: {trophyById[t.trophyId]?.desc}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
