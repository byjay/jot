const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\services\\aiService.ts', 'utf8');

// Add date normalization helper after RECEIPT_JSON_PATTERN
const insertAfter = "const RECEIPT_JSON_PATTERN = /\\{[\\s\\S]*\\}/;";
const dateHelper = `

// YYYY-MM-DD or similar → YY.MM.DD
const normalizeDate = (d) => {
  if (!d) return '';
  // Already YY.MM.DD
  if (/^\\d{2}\\.\\d{2}\\.\\d{2}$/.test(d)) return d;
  // YYYY-MM-DD
  const m = d.match(/(\\d{4})[\\-\\/\\.](\\d{1,2})[\\-\\/\\.](\\d{1,2})/);
  if (m) return m[1].slice(2) + '.' + m[2].padStart(2, '0') + '.' + m[3].padStart(2, '0');
  // YYYY.MM.DD
  const m2 = d.match(/(\\d{2})[\\-\\/\\.](\\d{1,2})[\\-\\/\\.](\\d{1,2})/);
  if (m2) return m2[1] + '.' + m2[2].padStart(2, '0') + '.' + m2[3].padStart(2, '0');
  return d;
};`;
c = c.replace(insertAfter, insertAfter + dateHelper);

// Apply normalizeDate in normalizeReceiptAnalysis 
c = c.replace(
  "const purchaseDate = String(value.purchaseDate ?? '').trim();",
  "const purchaseDate = normalizeDate(String(value.purchaseDate ?? '').trim());"
);

// Also fix inferPurchaseDate to return YY.MM.DD
c = c.replace(
  "return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;",
  "return match[1].slice(2) + '.' + match[2].padStart(2, '0') + '.' + match[3].padStart(2, '0');"
);

fs.writeFileSync('E:\\code-project\\jot\\services\\aiService.ts', c, 'utf8');
console.log('Date format fixed in aiService.ts');
