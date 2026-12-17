import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './' });
    // The first visit isn't controlled by the worker yet, so it lacks the
    // isolation headers needed for multi-threaded inference. Reload once.
    await navigator.serviceWorker.ready;
    const reloaded = sessionStorage.getItem('pocket.coi-reload');
    if (!self.crossOriginIsolated && !reloaded) {
      sessionStorage.setItem('pocket.coi-reload', '1');
      location.reload();
    }
  } catch {
    /* offline support is an enhancement; the app works without it */
  }
}
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
