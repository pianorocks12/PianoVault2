import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register service worker for offline capability and handle updates smoothly
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const hasControllerOnLoad = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        console.log('ServiceWorker registration successful with scope: ', reg.scope);

        // Periodically check for updates
        setInterval(() => {
          reg.update().catch((err) => console.debug('Failed to trigger periodic sw update check:', err));
        }, 60 * 60 * 1000); // Check every hour
      })
      .catch((err) => {
        console.error('ServiceWorker registration failed: ', err);
      });

    // Handle controller change (reloading the page once to apply updates)
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      
      // If there was no controller on page load, this is the first install, not an update.
      if (!hasControllerOnLoad) {
        return;
      }

      // Prevent infinite reload loops by checking session storage
      const lastReload = sessionStorage.getItem('pwa_last_reload');
      const now = Date.now();
      if (lastReload && now - parseInt(lastReload, 10) < 10000) {
        console.warn('PWA: Prevented potential infinite reload loop.');
        return;
      }

      refreshing = true;
      sessionStorage.setItem('pwa_last_reload', now.toString());
      console.log('PWA: New version detected and activated. Reloading page to apply updates...');
      window.location.reload();
    });
  });
}
