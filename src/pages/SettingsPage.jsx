import Settings from '../components/Settings.jsx';
import TopBar from '../components/TopBar.jsx';

export default function SettingsPage() {
  return (
    <main className="page">
      <TopBar />
      <h2 className="section-title">Settings</h2>
      <Settings />
    </main>
  );
}
