// Cache Bust Script
(function () {
  // Build version - CHANGE THIS ON EVERY DEPLOY
  const BUILD_VERSION = '2026.07.15.1000'; // Updated version
  const STORAGE_KEY = 'jot_build_version';

  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const storedVersion = localStorage.getItem(STORAGE_KEY);

  if (isLocal || storedVersion !== BUILD_VERSION) {
    console.log('[CacheBust] Version changed or Local Dev:', storedVersion, '->', BUILD_VERSION);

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

    // 4. Clear sessionStorage (preserving login session)
    const savedMemberName = sessionStorage.getItem('memberName');
    sessionStorage.clear();
    if (savedMemberName) {
      sessionStorage.setItem('memberName', savedMemberName);
    }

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
