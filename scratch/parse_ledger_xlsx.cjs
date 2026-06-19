const XLSX = require('xlsx');
const path = require('path');

const filePath = 'C:\\Users\\FREE\\Downloads\\거래내역조회20260608.xls';

try {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  
  // 2D Array 형식으로 데이터를 모두 가져옵니다.
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
  // 상위 30개의 행만 JSON으로 깔끔하게 출력해봅니다.
  console.log(JSON.stringify(data.slice(0, 30), null, 2));
} catch (err) {
  console.error('Failed to parse Excel:', err);
}
