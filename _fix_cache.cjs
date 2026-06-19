const fs = require('fs');

let app = fs.readFileSync('E:/code-project/jot/App.tsx', 'utf8');

const oldVersionCheck = `    const storedVersion = localStorage.getItem('app_build_version');
    if (storedVersion !== BUILD_VERSION) {
      console.log('[App] Version mismatch, clearing cache...');
      localStorage.setItem('app_build_version', BUILD_VERSION);
      // Force reload once to ensure fresh assets
      if (!sessionStorage.getItem('reloaded_once')) {
        sessionStorage.setItem('reloaded_once', 'true');
        window.location.reload();
      }
    }`;

const newVersionCheck = `    const storedVersion = localStorage.getItem('app_build_version');
    if (storedVersion !== BUILD_VERSION) {
      console.log('[App] Version mismatch, clearing stale data...');
      // \uAD6C \uBC84\uC804 \uC7A5\uBD80 \uB370\uC774\uD130 \uC644\uC804 \uC0AD\uC81C (INITIAL_DATA\uB85C \uC7AC\uC2DC\uC791)
      localStorage.removeItem('jot_ledger');
      localStorage.setItem('app_build_version', BUILD_VERSION);
      // Force reload once to ensure fresh assets
      if (!sessionStorage.getItem('reloaded_once')) {
        sessionStorage.setItem('reloaded_once', 'true');
        window.location.reload();
      }
    }`;

if (app.includes(oldVersionCheck)) {
  app = app.replace(oldVersionCheck, newVersionCheck);
  console.log('Version check updated with localStorage clear');
} else {
  console.log('ERROR: old version check not found');
}

fs.writeFileSync('E:/code-project/jot/App.tsx', app, 'utf8');
console.log('App.tsx saved');
