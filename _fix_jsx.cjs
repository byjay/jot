const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');

// Fix the JSX: wrap in a div instead of bare {}
c = c.replace(
  `{detailViewMode === 'image' ? (
                {getReceiptImages(selectedReceipt).map((img, idx) => (
                          <img key={idx} src={img} alt={\`영수증 \${idx + 1}\`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20 mb-2" />
                        ))}`,
  `{detailViewMode === 'image' ? (
                <div className="flex flex-col items-center gap-2 max-h-full overflow-y-auto">
                  {getReceiptImages(selectedReceipt).map((img, idx) => (
                    <img key={idx} src={img} alt={\`영수증 \${idx + 1}\`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20" />
                  ))}
                </div>`
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', c, 'utf8');
console.log('JSX fixed');
