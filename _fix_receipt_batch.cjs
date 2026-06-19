const fs = require('fs');

// === 1. Fix Community.tsx: batch receipts as one entry ===
let comm = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');

// Replace the entire submitPendingReceipts function
const oldSubmit = `const submitPendingReceipts = async () => {
    if (pendingImages.length === 0) return;
    setIsAnalyzing(true);
    let ok = 0;
    const errors = [];
    for (const { file, dataUrl } of pendingImages) {
      try {
        const compressed = await compressImage(dataUrl);
        const analysis = await analyzeReceiptWithAI(compressed);
        const title = receiptTitle.trim() || analysis?.merchant || file.name.replace(/\\.[^.]+$/, '');
        const nr: Receipt = {
          id: Date.now() + ok, name: title, user: currentUser,
          date: new Date().toLocaleDateString('ko-KR'), dataUrl: compressed,
          amount: analysis?.amount || 0, items: analysis?.items || '항목 점검 필요',
          purchaseDate: analysis?.purchaseDate || new Date().toLocaleDateString('ko-KR'),
          category: analysis?.category || '기타', analyzed: !!analysis, merchant: analysis?.merchant || ''
        };
        await saveReceipt(nr); ok++;
      } catch (err) {
        console.error('Receipt ' + file.name + ' failed:', err);
        errors.push(file.name);
      }
    }
    await refreshReceipts(); setPendingImages([]); setReceiptTitle('');
    if (errors.length > 0) {
      alert(ok + '건 완료, ' + errors.length + '건 실패: ' + errors.join(', '));
    } else if (ok > 0) {
      alert(ok + '건의 영수증이 분석/저장되었습니다.');
    }
    {  // finally block content
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };`;

const newSubmit = `const formatDateKR = () => {
    const d = new Date();
    const y = String(d.getFullYear()).slice(2);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return y + '.' + m + '.' + dd;
  };

  const submitPendingReceipts = async () => {
    if (pendingImages.length === 0) return;
    setIsAnalyzing(true);
    try {
      // 모든 이미지 압축
      const compressedImages: string[] = [];
      for (const { file, dataUrl } of pendingImages) {
        try {
          compressedImages.push(await compressImage(dataUrl));
        } catch (e) {
          console.warn('Compress failed for ' + file.name);
        }
      }
      if (compressedImages.length === 0) {
        alert('이미지 압축에 실패했습니다.');
        return;
      }

      // 첫 번째 이미지로 AI 분석
      const analysis = await analyzeReceiptWithAI(compressedImages[0]);
      const today = formatDateKR();
      const title = receiptTitle.trim() || analysis?.merchant || pendingImages[0].file.name.replace(/\\.[^.]+$/, '');

      // 여러 이미지를 JSON 배열로 저장 (1개면 그냥 문자열)
      const dataUrlValue = compressedImages.length > 1
        ? JSON.stringify(compressedImages)
        : compressedImages[0];

      const nr: Receipt = {
        id: Date.now(), name: title, user: currentUser,
        date: today, dataUrl: dataUrlValue,
        amount: analysis?.amount || 0,
        items: analysis?.items || '항목 점검 필요',
        purchaseDate: analysis?.purchaseDate || today,
        category: analysis?.category || '기타',
        analyzed: !!analysis,
        merchant: analysis?.merchant || ''
      };
      await saveReceipt(nr);
      await refreshReceipts();
      setPendingImages([]);
      setReceiptTitle('');
      alert(compressedImages.length + '장의 이미지가 1건의 영수증으로 저장되었습니다.');
    } catch (err) {
      console.error('Receipt upload failed:', err);
      alert('영수증 저장 실패: ' + (err instanceof Error ? err.message : '알 수 없는 오류'));
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };`;

if (comm.includes(oldSubmit)) {
  comm = comm.replace(oldSubmit, newSubmit);
  console.log('submitPendingReceipts replaced');
} else {
  console.log('WARN: submitPendingReceipts not found for replacement, trying normalized...');
  // Try normalized version
  const normalize = s => s.replace(/\r\n/g, '\n').replace(/\s+/g, ' ');
  const idx = comm.indexOf('const submitPendingReceipts');
  if (idx === -1) {
    console.log('ERROR: could not find submitPendingReceipts at all');
    process.exit(1);
  }
  // Find the end of the function by counting braces
  let depth = 0, start = idx, end = idx;
  let foundFirst = false;
  for (let i = idx; i < comm.length; i++) {
    if (comm[i] === '{') { depth++; foundFirst = true; }
    if (comm[i] === '}') { depth--; }
    if (foundFirst && depth === 0) {
      // Look for the semicolon after
      end = i + 1;
      if (comm[end] === ';') end++;
      break;
    }
  }
  const oldFn = comm.slice(start, end);
  comm = comm.slice(0, start) + newSubmit + comm.slice(end);
  console.log('submitPendingReceipts replaced via brace-counting');
}

// Also fix date format in getReceiptDate display
// Fix the receipt date format used in grouping
comm = comm.replace(
  /date: new Date\(\)\.toLocaleDateString\('ko-KR'\)/g,
  "date: formatDateKR()"
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', comm, 'utf8');
console.log('Community.tsx updated');

// === 2. Fix aiService.ts: fix date fallback format ===
let ai = fs.readFileSync('E:\\code-project\\jot\\services\\aiService.ts', 'utf8');

// Fix the OCR failure fallback date
ai = ai.replace(
  "purchaseDate: new Date().toISOString().slice(0, 10)",
  "purchaseDate: (() => { const d = new Date(); return String(d.getFullYear()).slice(2) + '.' + String(d.getMonth()+1).padStart(2,'0') + '.' + String(d.getDate()).padStart(2,'0'); })()"
);

fs.writeFileSync('E:\\code-project\\jot\\services\\aiService.ts', ai, 'utf8');
console.log('aiService.ts updated');
