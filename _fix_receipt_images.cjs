const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');

// Add helper function to parse receipt images (after formatDateKR)
const helperInsertPoint = 'const submitPendingReceipts';
const helper = `const getReceiptImages = (receipt: Receipt): string[] => {
    try {
      if (receipt.dataUrl.startsWith('[')) {
        const arr = JSON.parse(receipt.dataUrl);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [receipt.dataUrl];
  };

  `;
c = c.replace(helperInsertPoint, helper + helperInsertPoint);

// Fix grid view thumbnail - show first image
c = c.replace(
  '<img src={receipt.dataUrl} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />',
  '<img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />'
);

// Fix list view thumbnail - show first image
c = c.replace(
  '<img src={receipt.dataUrl} alt={getReceiptTitle(receipt)} className="h-full w-full object-cover" />',
  '<img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="h-full w-full object-cover" />'
);

// Fix detail view - show all images with scroll
c = c.replace(
  '<img src={selectedReceipt.dataUrl} alt="영수증 원본" className="max-w-full max-h-full rounded-xl shadow-2xl ring-1 ring-white/20" />',
  `{getReceiptImages(selectedReceipt).map((img, idx) => (
                          <img key={idx} src={img} alt={\`영수증 \${idx + 1}\`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20 mb-2" />
                        ))}`
);

// Add image count badge in grid view
c = c.replace(
  '<img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />',
  `<img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />
                              {getReceiptImages(receipt).length > 1 && (
                                <span className="absolute top-1 right-1 bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{getReceiptImages(receipt).length}장</span>
                              )}`
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', c, 'utf8');
console.log('Receipt images display updated');
