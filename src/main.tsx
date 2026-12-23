import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyTheme } from './theme';
import { getSettings, subscribeSettings } from './settings';
import './styles.css';

function syncTheme(): void {
  const s = getSettings();
  applyTheme(s.theme, s.appearance);
}

syncTheme();
subscribeSettings(syncTheme);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
