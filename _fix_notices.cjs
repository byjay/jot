const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\functions\\api\\notices.ts', 'utf8');

// Update GET to filter expired notices
c = c.replace(
  `"SELECT * FROM notices ORDER BY timestamp DESC"`,
  `"SELECT * FROM notices WHERE (expiresAt IS NULL OR expiresAt > ?) ORDER BY timestamp DESC"`
);
c = c.replace(
  `.all();
        return successResponse(results);`,
  `.bind(Date.now()).all();
        return successResponse(results);`
);

fs.writeFileSync('E:\\code-project\\jot\\functions\\api\\notices.ts', c, 'utf8');
console.log('Done');
