const fs = require('fs');
const src = fs.readFileSync('E:/code-project/jot/constants.ts', 'utf8');
const match = src.match(/INITIAL_DATA[^[]*(\[[\s\S]*\]);/);
const data = eval(match[1]);

const members = ['김봉정','김봉철','배정길','이해경','황상호','곽상태','이한욱'];
const seen = {};
const dupes = [];

data.forEach(tx => {
  if (tx.deposit > 0 && members.includes(tx.content)) {
    const key = tx.date + '|' + tx.content + '|' + tx.deposit;
    if (seen[key]) {
      dupes.push({ key, first: seen[key], second: tx });
    } else {
      seen[key] = tx;
    }
  }
});

console.log('Same date+person+amount duplicates:', dupes.length);
dupes.forEach(d => {
  console.log('DUPE:', d.key);
  console.log('  1st: id=' + d.first.id, 'memo=' + d.first.memo);
  console.log('  2nd: id=' + d.second.id, 'memo=' + d.second.memo);
});

// Also check same date+person (any amount)
const seen2 = {};
const dupes2 = [];
data.forEach(tx => {
  if (tx.deposit > 0 && members.includes(tx.content)) {
    const key = tx.date + '|' + tx.content;
    if (seen2[key]) {
      dupes2.push({ key, first: seen2[key], second: tx });
    } else {
      seen2[key] = tx;
    }
  }
});
console.log('\nSame date+person (any amount):', dupes2.length);
dupes2.forEach(d => {
  console.log('DUPE:', d.key);
  console.log('  1st: id=' + d.first.id, 'dep=' + d.first.deposit, 'memo=' + d.first.memo);
  console.log('  2nd: id=' + d.second.id, 'dep=' + d.second.deposit, 'memo=' + d.second.memo);
});
