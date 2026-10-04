import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { installBackGestureHandler } from './app/navigation';
import { App } from './ui/App';
import './ui/theme.css';

installBackGestureHandler();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
