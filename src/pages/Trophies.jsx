import TopBar from '../components/TopBar.jsx';
import { gameById, GAMES } from '../games/registry.js';
import { TROPHIES } from '../platform/achievements.js';
import { useStore } from '../platform/store.js';

const CUP = ['.######.', '########', '.######.', '..####..', '...##...', '...##...', '..####..', '.######.'];

function Cup({ color }) {
  return (
    <svg className="trophy-icon" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {CUP.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={color} /> : null)))}
    </svg>
  );
}

function formatTime(seconds = 0) {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export default function Trophies() {
  const earned = useStore((s) => s.trophies);
  const best = useStore((s) => s.best);
  const plays = useStore((s) => s.plays);
  const time = useStore((s) => s.time);
  const count = TROPHIES.filter((t) => earned[t.id]).length;
  const totalPlays = Object.values(plays).reduce((a, b) => a + b, 0);
  const totalTime = Object.values(time).reduce((a, b) => a + b, 0);

  return (
    <main className="page">
      <TopBar />
      <div className="trophy-summary">
        <div className="stat px-border">
          Trophies<b>{count} / {TROPHIES.length}</b>
        </div>
        <div className="stat px-border">
          Games played<b>{totalPlays}</b>
        </div>
        <div className="stat px-border">
          Time played<b>{formatTime(totalTime)}</b>
        </div>
      </div>

      <h2 className="section-title">Trophies</h2>
      <ul className="trophies">
        {TROPHIES.map((t) => {
          const got = !!earned[t.id];
          return (
            <li key={t.id} className={`trophy px-border${got ? '' : ' locked'}`}>
              <Cup color={got ? 'var(--yellow)' : 'var(--slate)'} />
              <div>
                <h3>{t.title}</h3>
                <p>
                  {gameById[t.game].title}: {t.desc}
                </p>
                <span className="sr-only">{got ? 'Earned' : 'Not earned yet'}</span>
              </div>
            </li>
          );
        })}
      </ul>

      <h2 className="section-title">Stats</h2>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th scope="col">Game</th>
              <th scope="col">Best</th>
              <th scope="col" className="num">Plays</th>
              <th scope="col" className="num">Time</th>
            </tr>
          </thead>
          <tbody>
            {GAMES.map((g) => (
              <tr key={g.id}>
                <th scope="row" style={{ color: g.color }}>
                  {g.title}
                </th>
                <td>{best[g.id] === undefined ? '–' : `${best[g.id]} ${g.scoreLabel.toLowerCase()}`}</td>
                <td className="num">{plays[g.id] ?? 0}</td>
                <td className="num">{formatTime(time[g.id])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
