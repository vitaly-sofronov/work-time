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

// Просим браузер не вытеснять локальные данные при нехватке места
if (navigator.storage && typeof navigator.storage.persist === 'function') {
  void navigator.storage.persist().catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
