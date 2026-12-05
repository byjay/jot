import type { Transaction } from './types';
import { parseTxDate } from './format';

const HEADER_HINTS = ['날짜', '일시', '거래일', '기재내용', '내용', '출금', '입금', '잔액', '찾으신', '맡기신', '거래후'];

const cleanNumber = (value: string) => Number(String(value).replace(/[^0-9-]/g, '')) || 0;

const splitRow = (line: string) => {
  if (line.includes('\t')) return line.split('\t').map((cell) => cell.trim());
  if (line.includes('|')) return line.split('|').map((cell) => cell.trim());
  return line.split(/\s{2,}/).map((cell) => cell.trim());
};

export interface ParsedLedger {
  transactions: Transaction[];
  skipped: number;
  columns: string[];
}

export function parseBankTable(text: string): ParsedLedger {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^[-=]+$/.test(line));
  if (!lines.length) return { transactions: [], skipped: 0, columns: [] };

  let header: string[] | null = null;
  let startIndex = 0;
  for (let i = 0; i < Math.min(5, lines.length); i += 1) {
    const cells = splitRow(lines[i]);
    if (cells.filter((cell) => HEADER_HINTS.some((hint) => cell.includes(hint))).length >= 2) {
      header = cells;
      startIndex = i + 1;
      break;
    }
  }

  const columns = header || [];
  const find = (keywords: string[]) =>
    header ? header.findIndex((cell) => keywords.some((keyword) => cell.includes(keyword))) : -1;

  const idxDate = header ? find(['거래일시', '거래일', '날짜', '일시']) : 0;
  const idxContent = header ? find(['기재내용', '내용', '적요']) : 1;
  const idxWithdrawal = header ? find(['출금', '찾으신']) : 2;
  const idxDeposit = header ? find(['입금', '맡기신']) : 3;
  const idxBalance = header ? find(['잔액', '거래후']) : 4;
  const idxMemo = header ? find(['메모', '비고']) : -1;

  const transactions: Transaction[] = [];
  let skipped = 0;

  lines.slice(startIndex).forEach((line, index) => {
    const cells = splitRow(line);
    if (cells.length < 2) {
      skipped += 1;
      return;
    }
    const dateCell = cells[idxDate >= 0 ? idxDate : 0] || '';
    const parsed = parseTxDate(dateCell);
    if (!parsed) {
      skipped += 1;
      return;
    }
    const timeMatch = dateCell.match(/(\d{1,2}:\d{1,2})/);
    const content = cells[idxContent >= 0 ? idxContent : 1] || '';
    const withdrawal = idxWithdrawal >= 0 ? cleanNumber(cells[idxWithdrawal] || '') : 0;
    const deposit = idxDeposit >= 0 ? cleanNumber(cells[idxDeposit] || '') : 0;
    const balance = idxBalance >= 0 ? cleanNumber(cells[idxBalance] || '') : 0;
    if (!content && !withdrawal && !deposit) {
      skipped += 1;
      return;
    }
    transactions.push({
      id: `${parsed.key.replace(/-/g, '')}${(timeMatch?.[1] || '0000').replace(':', '')}${balance}${index}`,
      date: `${String(parsed.year).slice(2)}.${String(parsed.month).padStart(2, '0')}.${String(parsed.day).padStart(2, '0')}`,
      transactionTime: timeMatch?.[1] || '',
      rawContent: content,
      content,
      withdrawal,
      deposit,
      balance,
      memo: idxMemo >= 0 ? cells[idxMemo] || '' : '',
    });
  });

  return { transactions, skipped, columns };
}

export function mergeTransactions(existing: Transaction[], incoming: Transaction[]): Transaction[] {
  const keyOf = (tx: Transaction) =>
    `${parseTxDate(tx.date)?.key || tx.date}|${tx.transactionTime || ''}|${Number(tx.deposit || 0)}|${Number(tx.withdrawal || 0)}|${Number(tx.balance || 0)}|${tx.content || tx.rawContent || ''}`;
  const map = new Map<string, Transaction>();
  for (const tx of incoming) map.set(keyOf(tx), tx);
  for (const tx of existing) if (!map.has(keyOf(tx))) map.set(keyOf(tx), tx);
  return Array.from(map.values());
}
