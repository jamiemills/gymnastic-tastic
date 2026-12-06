import './style.css';
import { App } from './app.ts';

const root = document.getElementById('app');
if (!root) throw new Error('Missing app root');

try {
  new App();
  root.dataset.ready = 'true';
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((error) => {
        console.warn('Service worker registration failed', error);
      });
    });
  }
} catch (error) {
  console.error(error);
  root.innerHTML = `<div class="fatal">Could not start the game. Please reload.</div>`;
}
