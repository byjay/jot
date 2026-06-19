const fs = require('fs');

let comm = fs.readFileSync('E:/code-project/jot/components/Community.tsx', 'utf8');

// 1. Add receiptTitle state after receiptView state
comm = comm.replace(
  "const [receiptView, setReceiptView] = useState<'grid' | 'list'>('list');",
  "const [receiptView, setReceiptView] = useState<'grid' | 'list'>('list');\n  const [receiptTitle, setReceiptTitle] = useState('');"
);
console.log('1. receiptTitle state added');

// 2. Fix compressImage: more aggressive compression (800px, 0.5)
comm = comm.replace(
  'const compressImage = (dataUrl, maxSize = 1200, quality = 0.7)',
  'const compressImage = (dataUrl: string, maxSize = 800, quality = 0.5): Promise<string>'
);
console.log('2. compressImage defaults updated');

// 3. CRITICAL FIX: use compressed dataUrl for storage, not original
comm = comm.replace(
  `        const compressed = await compressImage(dataUrl);
        const analysis = await analyzeReceiptWithAI(compressed);
        const nr: Receipt = {
          id: Date.now() + ok, name: file.name, user: currentUser,
          date: new Date().toLocaleDateString('ko-KR'), dataUrl,`,
  `        const compressed = await compressImage(dataUrl);
        const analysis = await analyzeReceiptWithAI(compressed);
        const title = receiptTitle.trim() || analysis?.merchant || file.name.replace(/\\.[^.]+$/, '');
        const nr: Receipt = {
          id: Date.now() + ok, name: title, user: currentUser,
          date: new Date().toLocaleDateString('ko-KR'), dataUrl: compressed,`
);
console.log('3. dataUrl -> compressed fix applied');


// 4. Clear receiptTitle after submit
comm = comm.replace(
  "await refreshReceipts(); setPendingImages([]);",
  "await refreshReceipts(); setPendingImages([]); setReceiptTitle('');"
);
console.log('4. receiptTitle clear on submit');

// 5. Add title input + reorganize the receipt upload UI section
// Find the receipt upload section and add title input before the submit button
const oldUploadHeader = `              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-icons-round text-blue-600 text-lg">receipt_long</span>
                  <span className="text-sm font-extrabold text-gray-800">\uC601\uC218\uC99D \uB4F1\uB85D</span>
                  <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-bold">{pendingImages.length}/5</span>
                </div>
                {pendingImages.length > 0 && (
                  <button onClick={submitPendingReceipts} className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all">
                    <span className="material-icons-round text-sm">cloud_upload</span>
                    \uBD84\uC11D/\uC800\uC7A5
                  </button>
                )}
              </div>`;


const newUploadHeader = `              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-icons-round text-blue-600 text-lg">receipt_long</span>
                  <span className="text-sm font-extrabold text-gray-800">\uC601\uC218\uC99D \uB4F1\uB85D</span>
                  <span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-bold">{pendingImages.length}/5</span>
                </div>
                {pendingImages.length > 0 && (
                  <button onClick={submitPendingReceipts} className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all" disabled={isAnalyzing}>
                    <span className="material-icons-round text-sm">{isAnalyzing ? 'hourglass_top' : 'cloud_upload'}</span>
                    {isAnalyzing ? '\uBD84\uC11D\uC911...' : '\uBD84\uC11D/\uC800\uC7A5'}
                  </button>
                )}
              </div>
              {pendingImages.length > 0 && (
                <input
                  type="text"
                  placeholder="\uC81C\uBAA9 \uC785\uB825 (\uC608: 3\uC6D4 \uC815\uADDC\uBAA8\uC784 \uC2DD\uBE44)"
                  value={receiptTitle}
                  onChange={(e) => setReceiptTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                />
              )}`;

if (comm.includes(oldUploadHeader)) {
  comm = comm.replace(oldUploadHeader, newUploadHeader);
  console.log('5. Title input added to upload UI');
} else {
  console.log('5. WARN: oldUploadHeader not found, trying flexible match');
  // Use a more flexible approach
  comm = comm.replace(
    /(<div className="flex items-center justify-between">[\s\S]*?분석\/저장[\s\S]*?<\/button>\s*\)}\s*<\/div>)/,
    newUploadHeader
  );
  console.log('5. Title input added via regex');
}


// 6. Change grouping from date to category (모임별)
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
    // \uBAA8\uC784\uBCC4(\uCE74\uD14C\uACE0\uB9AC) + \uB0A0\uC9DC\uBCC4 \uC815\uB9AC
    const grouped: Record<string, Receipt[]> = {};
    receipts.forEach(receipt => {
      const cat = receipt.category?.trim() || '\uAE30\uD0C0';
      const date = getReceiptDate(receipt);
      const key = cat + ' \uFF5C ' + date;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(receipt);
    });
    return Object.entries(grouped)
      .sort((a, b) => {
        // \uCD5C\uC2E0 \uB0A0\uC9DC \uC6B0\uC120
        const dateA = a[1][0] ? getReceiptDate(a[1][0]) : '';
        const dateB = b[1][0] ? getReceiptDate(b[1][0]) : '';
        return dateB.localeCompare(dateA);
      })
      .map(([key, items]) => [key, [...items].sort((a, b) => b.id - a.id)] as const);
  }, [receipts]);`;

if (comm.includes(oldGrouping)) {
  comm = comm.replace(oldGrouping, newGrouping);
  console.log('6. Grouping changed to category+date');
} else {
  console.log('6. WARN: old grouping not found exactly');
}

fs.writeFileSync('E:/code-project/jot/components/Community.tsx', comm, 'utf8');
console.log('Community.tsx saved');

// 7. Update BUILD_VERSION
let app = fs.readFileSync('E:/code-project/jot/App.tsx', 'utf8');
app = app.replace(
  /const BUILD_VERSION = '[^']*'/,
  "const BUILD_VERSION = '2026.03.31.1900'"
);
fs.writeFileSync('E:/code-project/jot/App.tsx', app, 'utf8');
console.log('7. BUILD_VERSION updated');

console.log('All receipt fixes applied!');
