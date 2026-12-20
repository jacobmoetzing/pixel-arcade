import { useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router';
import { setAudioSettings, unlockAudio } from './engine/audio.js';
import { useStore } from './platform/store.js';
import Home from './pages/Home.jsx';
import Play from './pages/Play.jsx';
import Trophies from './pages/Trophies.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  const volume = useStore((s) => s.settings.volume);
  const muted = useStore((s) => s.settings.muted);
  const scanlines = useStore((s) => s.settings.scanlines);

  useEffect(() => setAudioSettings({ volume, muted }), [volume, muted]);

  // Browsers only allow sound after the first key press or tap.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('scanlines', scanlines);
  }, [scanlines]);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play/:id" element={<Play />} />
        <Route path="/trophies" element={<Trophies />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </HashRouter>
  );
}
