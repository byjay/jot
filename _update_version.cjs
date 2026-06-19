const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\App.tsx', 'utf8');
c = c.replace("const BUILD_VERSION = '2026.03.31.2300'", "const BUILD_VERSION = '2026.03.31.2330'");
fs.writeFileSync('E:\\code-project\\jot\\App.tsx', c, 'utf8');
console.log('Version updated');
