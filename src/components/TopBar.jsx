import { Link, NavLink } from 'react-router';

export default function TopBar() {
  return (
    <header className="topbar">
      <Link to="/" className="logo" aria-label="Pixel Arcade home">
        <img className="logo-mark" src="favicon.svg" alt="" width="32" height="32" />
        <h1>
          <span>Pixel</span> <span>Arcade</span>
        </h1>
      </Link>
      <nav aria-label="Main">
        <NavLink to="/" end className="btn btn-ghost btn-small">
          Games
        </NavLink>
        <NavLink to="/trophies" className="btn btn-ghost btn-small">
          Trophies
        </NavLink>
        <NavLink to="/settings" className="btn btn-ghost btn-small">
          Settings
        </NavLink>
      </nav>
    </header>
  );
}
