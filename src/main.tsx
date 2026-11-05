import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { unlockAudio } from './app/alerts';
import { startBackgroundSync } from './app/backgroundSync';
import { installBackGestureHandler } from './app/navigation';
import { adoptTypedStoryteller } from './app/storyteller';
import { App } from './ui/App';
import './ui/theme.css';

installBackGestureHandler();
startBackgroundSync();
// If it doesn't work out, it's tried again next time the app opens.
adoptTypedStoryteller().catch(() => undefined);
// Browsers only allow sound after a tap; every tap keeps the timer alerts able to play.
window.addEventListener('pointerdown', unlockAudio);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
