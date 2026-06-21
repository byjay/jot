// Cache Bust Script
(function () {
  // Build version - CHANGE THIS ON EVERY DEPLOY
  const BUILD_VERSION = '2026.06.21.SOUTH_AFRICA_FIXED';
  const STORAGE_KEY = 'jot_build_version';

  // Check if version changed
  const storedVersion = localStorage.getItem(STORAGE_KEY);

  if (storedVersion !== BUILD_VERSION) {
    console.log('[CacheBust] Version changed:', storedVersion, '->', BUILD_VERSION);

    // 1. Unregister all service workers
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (registrations) {
        registrations.forEach(function (registration) {
          registration.unregister();
          console.log('[CacheBust] ServiceWorker unregistered');
        });
      });
    }

    // 2. Clear all caches
    if ('caches' in window) {
      caches.keys().then(function (names) {
        names.forEach(function (name) {
          caches.delete(name);
          console.log('[CacheBust] Cache deleted:', name);
        });
      });
    }

    // 3. Clear localStorage (except version)
    const keys = Object.keys(localStorage);
    keys.forEach(function (key) {
      if (key !== STORAGE_KEY) {
        localStorage.removeItem(key);
      }
    });

    // 4. Clear sessionStorage
    sessionStorage.clear();

    // 5. Store new version
    localStorage.setItem(STORAGE_KEY, BUILD_VERSION);

    // 6. Force reload with cache bust
    if (!window.location.href.includes('?nocache=')) {
      const separator = window.location.href.includes('?') ? '&' : '?';
      window.location.href = window.location.href + separator + 'nocache=' + Date.now();
      return;
    }
  }

  console.log('[CacheBust] Version match:', BUILD_VERSION);
})();
