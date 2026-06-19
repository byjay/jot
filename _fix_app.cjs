const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\App.tsx', 'utf8');

// Update version
c = c.replace(
  "const BUILD_VERSION = '2026.03.31.1900'",
  "const BUILD_VERSION = '2026.03.31.2300'"
);

// Add localStorage clear for jot_ledger on version mismatch
c = c.replace(
  "console.log('[App] Version mismatch, clearing cache...');\n      localStorage.setItem('app_build_version', BUILD_VERSION);",
  "console.log('[App] Version mismatch, clearing cache...');\n      localStorage.removeItem('jot_ledger');\n      localStorage.setItem('app_build_version', BUILD_VERSION);"
);

fs.writeFileSync('E:\\code-project\\jot\\App.tsx', c, 'utf8');
console.log('Done');
