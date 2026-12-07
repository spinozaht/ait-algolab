/** Point d'entrée : polices hors ligne, styles, installation PWA et rendu de l'application. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './styles.css';
import { App } from './App';
import { listenInstallPrompt } from '@/lib/install';
import { isNative } from '@/lib/platform';

listenInstallPrompt();

if (!isNative() && 'serviceWorker' in navigator && import.meta.env.PROD) {
  // Le service worker est à la racine du site (../sw.js depuis app/) : il couvre la page de téléchargement et l'application.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('../sw.js', window.location.href), { scope: new URL('../', window.location.href).pathname }).catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
