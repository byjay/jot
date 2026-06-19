const fs = require('fs');
let comm = fs.readFileSync('E:/code-project/jot/components/Community.tsx', 'utf8');

// The old grouping text (exactly as in file with \r\n)
const oldGrouping = `  const groupedReceipts = useMemo(() => (
    Object.entries(
      receipts.reduce((groups, receipt) => {
        const date = getReceiptDate(receipt);
        if (!groups[date]) {
          groups[date] = [];
        }
        groups[date].push(receipt);
        return groups;
      }, {} as Record<string, Receipt[]>)
    )
      .sort((left, right) => right[0].localeCompare(left[0]))
      .map(([date, groupReceipts]) => [
        date,
        [...groupReceipts].sort((left, right) => right.id - left.id)
      ] as const)
  ), [receipts]);`;

const newGrouping = `  const groupedReceipts = useMemo(() => {
    const grouped: Record<string, Receipt[]> = {};
    receipts.forEach(receipt => {
      const cat = receipt.category?.trim() || '\uAE30\uD0C0';
      const date = getReceiptDate(receipt);
      const key = cat + ' | ' + date;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(receipt);
    });
    return Object.entries(grouped)
      .sort((a, b) => {
        const dateA = a[1][0] ? getReceiptDate(a[1][0]) : '';
        const dateB = b[1][0] ? getReceiptDate(b[1][0]) : '';
        return dateB.localeCompare(dateA);
      })
      .map(([key, items]) => [key, [...items].sort((a, b) => b.id - a.id)] as const);
  }, [receipts]);`;

// Normalize line endings for matching
const normComm = comm.replace(/\r\n/g, '\n');
const normOld = oldGrouping.replace(/\r\n/g, '\n');

if (normComm.includes(normOld)) {
  comm = comm.replace(/\r\n/g, '\n').replace(normOld, newGrouping).replace(/\n/g, '\r\n');
  fs.writeFileSync('E:/code-project/jot/components/Community.tsx', comm, 'utf8');
  console.log('Grouping replaced successfully');
} else {
  console.log('ERROR: still cannot find old grouping');
  // Show what's around line 365
  const lines = comm.split(/\r?\n/);
  for (let i = 363; i < 383; i++) {
    console.log((i+1) + ': ' + lines[i]);
  }
}
