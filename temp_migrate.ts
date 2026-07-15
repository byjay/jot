import { INITIAL_DATA } from './constants';
import * as fs from 'fs';

let sql = `
-- transactions 테이블 초기화 및 스키마 보장
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY,
    date TEXT NOT NULL,
    transactionTime TEXT,
    rawContent TEXT,
    content TEXT NOT NULL,
    withdrawal INTEGER DEFAULT 0,
    deposit INTEGER DEFAULT 0,
    balance INTEGER DEFAULT 0,
    memo TEXT
);
DELETE FROM transactions;
`;

for (const tx of INITIAL_DATA) {
  const time = tx.transactionTime || '';
  const raw = tx.rawContent || '';
  const content = tx.content || '';
  const withdrawal = tx.withdrawal || 0;
  const deposit = tx.deposit || 0;
  const balance = tx.balance || 0;
  const memo = tx.memo || '';
  
  // Escape single quotes for SQL
  const escape = (str: string) => str.replace(/'/g, "''");

  sql += `INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo) VALUES (${tx.id}, '${escape(tx.date)}', '${escape(time)}', '${escape(raw)}', '${escape(content)}', ${withdrawal}, ${deposit}, ${balance}, '${escape(memo)}');\n`;
}

fs.writeFileSync('temp_ledger.sql', sql, 'utf-8');
console.log('SQL generated successfully in temp_ledger.sql');
