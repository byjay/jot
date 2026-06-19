const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');

// Normalize line endings first
c = c.replace(/\r\n/g, '\n');

// Find and replace the problematic section
const old = `{detailViewMode === 'image' ? (
                {getReceiptImages(selectedReceipt).map((img, idx) => (
                          <img key={idx} src={img} alt={\`영수증 \${idx + 1}\`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20 mb-2" />
                        ))}
              )`;

const fixed = `{detailViewMode === 'image' ? (
                <div className="flex flex-col items-center gap-2 max-h-full overflow-y-auto">
                  {getReceiptImages(selectedReceipt).map((img, idx) => (
                    <img key={idx} src={img} alt={\`영수증 \${idx + 1}\`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20" />
                  ))}
                </div>
              )`;

if (c.includes(old)) {
  c = c.replace(old, fixed);
  console.log('Fixed successfully');
} else {
  console.log('Pattern not found, trying line-by-line...');
  // Direct line replacement
  const lines = c.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("{getReceiptImages(selectedReceipt).map((img, idx) => (")) {
      // Replace this block (lines i-2 to i+2)
      const indent = '                ';
      lines[i] = indent + '<div className="flex flex-col items-center gap-2 max-h-full overflow-y-auto">';
      lines.splice(i + 1, 0, indent + '  {getReceiptImages(selectedReceipt).map((img, idx) => (');
      lines.splice(i + 2, 0, indent + '    <img key={idx} src={img} alt={`영수증 ${idx + 1}`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20" />');
      lines.splice(i + 3, 0, indent + '  ))}');
      lines.splice(i + 4, 0, indent + '</div>');
      // Remove old img and closing lines
      // Find the old `))}` line
      for (let j = i + 5; j < i + 10 && j < lines.length; j++) {
        if (lines[j].trim().startsWith('<img key={idx}')) {
          lines.splice(j, 1);
          j--;
        }
        if (lines[j] && lines[j].trim() === '))}') {
          lines.splice(j, 1);
          break;
        }
      }
      console.log('Fixed via line-by-line at line ' + (i + 1));
      break;
    }
  }
  c = lines.join('\n');
}

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', c, 'utf8');
console.log('Done');
