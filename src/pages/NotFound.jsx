import { Link } from 'react-router';
import TopBar from '../components/TopBar.jsx';

export default function NotFound() {
  return (
    <main className="page">
      <TopBar />
      <div className="center-page">
        <div>
          <h2>Game not found</h2>
          <p className="lede">That cartridge isn’t in this arcade.</p>
          <Link to="/" className="btn btn-primary">
            Back to games
          </Link>
        </div>
      </div>
    </main>
  );
}
