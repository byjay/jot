const fs = require('fs');
const path = require('path');

const files = [
  'public/receipts/20260328_gangssimoksam.jpg',
  'public/receipts/20260328_nun-kkot.jpg',
  'public/receipts/20260329_golden-karaoke.jpg'
];

const results = files.map(file => {
  const data = fs.readFileSync(file);
  return {
    name: path.basename(file),
    base64: `data:image/jpeg;base64,${data.toString('base64')}`
  };
});

fs.writeFileSync('receipts_base64.json', JSON.stringify(results), 'utf-8');
console.log('Base64 conversion complete.');
