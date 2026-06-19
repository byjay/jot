const fs = require('fs');
const path = require('path');

try {
  // constants.ts 텍스트 읽기
  let content = fs.readFileSync(path.join(__dirname, '../constants.ts'), 'utf8');

  // typescript 특유의 구문 제거하여 JS로 실행 가능하게 만들기
  content = content.replace("import { Transaction } from './types';", "");
  content = content.replace("export const INITIAL_DATA: Transaction[] =", "const INITIAL_DATA =");
  content = content.replace("export const BUILD_TIME =", "const BUILD_TIME =");
  content = content.replace("export const DATA_SYNC_DATE =", "const DATA_SYNC_DATE =");

  // 임시 모듈화하여 파일로 저장해서 require 하기
  const tempJsFile = path.join(__dirname, 'temp_constants.cjs');
  fs.writeFileSync(tempJsFile, content + '\nmodule.exports = { INITIAL_DATA };', 'utf8');

  // require 해서 가져오기
  const { INITIAL_DATA } = require(tempJsFile);

  // SQL 생성
  let sql = `DELETE FROM transactions;\n`;

  for (const tx of INITIAL_DATA) {
    const transactionTime = tx.transactionTime || '';
    const rawContent = tx.rawContent || '';
    const contentName = tx.content || '';
    const withdrawal = tx.withdrawal || 0;
    const deposit = tx.deposit || 0;
    const balance = tx.balance || 0;
    const memo = tx.memo || '';

    sql += `INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo) VALUES (${tx.id}, '${tx.date}', '${transactionTime}', '${rawContent.replace(/'/g, "''")}', '${contentName.replace(/'/g, "''")}', ${withdrawal}, ${deposit}, ${balance}, '${memo.replace(/'/g, "''")}');\n`;
  }

  const outputSqlFile = path.join(__dirname, 'reset_db_20260607.sql');
  fs.writeFileSync(outputSqlFile, sql, 'utf8');
  console.log('SQL generated successfully at: ' + outputSqlFile);

  // 임시 파일 삭제
  fs.unlinkSync(tempJsFile);
} catch (err) {
  console.error('Failed to generate SQL:', err);
  process.exit(1);
}
