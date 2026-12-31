import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { unlockAudio } from './app/alerts';
import { startBackgroundSync } from './app/backgroundSync';
import { startAppUpdates } from './app/appUpdates';
import { listenForInstallPrompt } from './app/install';
import { installBackGestureHandler } from './app/navigation';
import { adoptTypedStoryteller } from './app/storyteller';
import { PublicHandout } from './ui/screens/PlayerSheet';
import { App } from './ui/App';
import { applyTheme, readTheme } from './app/appearance';
import '@fontsource/source-serif-4/latin-500.css';
import './ui/theme.css';
import './ui/appearance.css';
import './ui/redesign.css';
import './ui/finished.css';

applyTheme(readTheme());

const handout = new URLSearchParams(location.search).has('player-sheet');
if (!handout) {
  installBackGestureHandler();
  listenForInstallPrompt();
  startBackgroundSync();
  startAppUpdates();
  // If it doesn't work out, it's tried again next time the app opens.
  adoptTypedStoryteller().catch(() => undefined);
  // Browsers only allow sound after a tap; every tap keeps the timer alerts able to play.
  window.addEventListener('pointerdown', unlockAudio);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{handout ? <PublicHandout /> : <App />}</StrictMode>,
);
