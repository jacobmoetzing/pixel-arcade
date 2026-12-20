import { Link } from 'react-router';
import Cover from './Cover.jsx';

export default function GameCard({ game, index, best }) {
  return (
    <Link to={`/play/${game.id}`} className="cart px-border" style={{ '--accent': game.color }}>
      <div className="cart-label" />
      <Cover id={game.id} />
      <span className="cart-num" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="cart-body">
        <h2>{game.title}</h2>
        <p className="cart-tagline">{game.tagline}</p>
        <p className="cart-best">
          {best === undefined ? 'Not played yet' : `${game.scoreLabel}: ${best}`}
        </p>
      </div>
    </Link>
  );
}
