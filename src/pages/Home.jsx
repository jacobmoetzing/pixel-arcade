import { useEffect } from 'react';
import { Link } from 'react-router';
import Cover from '../components/Cover.jsx';
import GameCard from '../components/GameCard.jsx';
import TopBar from '../components/TopBar.jsx';
import { gameById, GAMES } from '../games/registry.js';
import { useStore } from '../platform/store.js';

export default function Home() {
  const best = useStore((s) => s.best);
  const lastId = useStore((s) => s.last);
  const last = lastId ? gameById[lastId] : null;

  // Warm up the most recent game so "Continue" opens instantly.
  useEffect(() => {
    last?.load().catch(() => {});
  }, [last]);

  return (
    <main className="page">
      <TopBar />
      <p className="lede">Ten tiny games. Scores and trophies stay in this browser.</p>

      {last && (
        <section aria-label="Continue">
          <div className="continue px-border" style={{ '--accent': last.color }}>
            <Cover id={last.id} />
            <div className="continue-text">
              <span className="kicker">Continue</span>
              <h2>{last.title}</h2>
              <p className="lede">{best[last.id] === undefined ? last.tagline : `${last.scoreLabel}: ${best[last.id]}`}</p>
            </div>
            <Link to={`/play/${last.id}`} className="btn btn-primary">
              Play ▶
            </Link>
          </div>
        </section>
      )}

      <h2 className="section-title">All games</h2>
      <ul className="grid">
        {GAMES.map((g, i) => (
          <li key={g.id}>
            <GameCard game={g} index={i} best={best[g.id]} />
          </li>
        ))}
      </ul>
    </main>
  );
}
