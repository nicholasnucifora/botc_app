import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { unlockAudio } from './app/alerts';
import { installBackGestureHandler } from './app/navigation';
import { App } from './ui/App';
import './ui/theme.css';

installBackGestureHandler();
// Browsers only allow sound after a tap; every tap keeps the timer alerts able to play.
window.addEventListener('pointerdown', unlockAudio);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
