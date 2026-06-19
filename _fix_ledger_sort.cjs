const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Dashboard.tsx', 'utf8');
c = c.replace(/\r\n/g, '\n');

// Fix: sort within each month group - descending (newest first)
c = c.replace(
  `const dd = (pa.year - pb.year) || (pa.month - pb.month) || (pa.day - pb.day);
      return dd !== 0 ? dd : a.id - b.id;`,
  `const dd = (pb.year - pa.year) || (pb.month - pa.month) || (pb.day - pa.day);
      return dd !== 0 ? dd : b.id - a.id;`
);

// Fix: sort month groups - descending (newest month first)
c = c.replace(
  `return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));`,
  `return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));`
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Dashboard.tsx', c, 'utf8');
console.log('Dashboard.tsx: ledger sort fixed to descending');
