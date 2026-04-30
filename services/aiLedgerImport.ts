import type { Transaction } from '../types';
import { compareTransactionsDesc, getTransactionMergeKey, mapContent, parseTransactionTime, processExcelData } from './dataService';

export interface AiTransactionPayload {
  isTransaction?: boolean;
  date?: string;
  content?: string;
  rawContent?: string;
  amount?: number;
  withdrawal?: number;
  deposit?: number;
  balance?: number;
  transactionTime?: string;
  type?: 'deposit' | 'withdrawal';
  memo?: string;
}

export interface LedgerMergeResult {
  merged: Transaction[];
  added: Transaction[];
  duplicates: Transaction[];
}

const sortTransactionsDesc = compareTransactionsDesc;

export const normalizeLedgerDate = (dateStr?: string | null): string => {
  if (!dateStr) return '';

  const trimmed = String(dateStr).trim();
  if (!trimmed) return '';

  const match = trimmed.match(/(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!match) return '';

  let [, year, month, day] = match;
  if (year.length === 4) {
    year = year.slice(2);
  }

  return `${year.padStart(2, '0')}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`;
};

export const isFutureLedgerDate = (dateStr: string): boolean => {
  const normalized = normalizeLedgerDate(dateStr);
  if (!normalized) return false;

  const [yy, mm, dd] = normalized.split('.');
  const candidate = new Date(Number(`20${yy}`), Number(mm) - 1, Number(dd));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return candidate.getTime() > today.getTime();
};

export const detectLedgerTransactionsFromChat = (rawText: string): Transaction[] => {
  const looksStructured = rawText.includes('\t') || rawText.split('\n').length >= 2;
  if (!looksStructured) {
    return [];
  }

  try {
    return processExcelData(rawText);
  } catch (error) {
    console.error('[aiLedgerImport] structured parse failed:', error);
    return [];
  }
};

export const buildTransactionFromAiPayload = (
  payload: AiTransactionPayload,
  idSeed: number
): Transaction | null => {
  const normalizedDate = normalizeLedgerDate(payload.date);
  const withdrawal = Number(payload.withdrawal || 0);
  const deposit = Number(payload.deposit || 0);
  const amount = Number(payload.amount || Math.max(withdrawal, deposit, 0));
  const type = payload.type;
  const rawContent = String(payload.rawContent || payload.content || '').trim();
  const mappedContent = mapContent(String(payload.content || rawContent || '').trim());

  if (!normalizedDate || !mappedContent || !rawContent || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const inferredType = type || (deposit > 0 ? 'deposit' : withdrawal > 0 ? 'withdrawal' : undefined);
  if (inferredType !== 'deposit' && inferredType !== 'withdrawal') {
    return null;
  }

  const transactionTime = String(payload.transactionTime || parseTransactionTime(String(payload.date || ''))).trim();

  return {
    id: idSeed,
    date: normalizedDate,
    transactionTime: transactionTime || undefined,
    rawContent,
    content: mappedContent,
    withdrawal: inferredType === 'withdrawal' ? Math.round(withdrawal || amount) : 0,
    deposit: inferredType === 'deposit' ? Math.round(deposit || amount) : 0,
    balance: Math.round(Number(payload.balance || 0)),
    memo: String(payload.memo || '').trim()
  };
};

export const extractTransactionsFromAiPayload = (payload: any, idSeed = Date.now()): Transaction[] => {
  const transactionPayloads: AiTransactionPayload[] = [];

  if (payload?.isTransaction) {
    transactionPayloads.push(payload as AiTransactionPayload);
  }

  if (payload?.isLedgerBatch && Array.isArray(payload.transactions)) {
    transactionPayloads.push(...payload.transactions);
  }

  if (!payload?.isLedgerBatch && Array.isArray(payload?.transactions)) {
    transactionPayloads.push(...payload.transactions);
  }

  return transactionPayloads
    .map((item, index) => buildTransactionFromAiPayload(item, idSeed + index))
    .filter((transaction): transaction is Transaction => Boolean(transaction));
};

export const mergeTransactionsWithoutDuplicates = (
  existing: Transaction[],
  incoming: Transaction[]
): LedgerMergeResult => {
  const mergedByKey = new Map<string, Transaction>();
  const duplicates: Transaction[] = [];
  const added: Transaction[] = [];

  for (const transaction of [...existing].sort(sortTransactionsDesc)) {
    const mergeKey = getTransactionMergeKey(transaction);
    if (!mergedByKey.has(mergeKey)) {
      mergedByKey.set(mergeKey, transaction);
    }
  }

  for (const transaction of [...incoming].sort(sortTransactionsDesc)) {
    const mergeKey = getTransactionMergeKey(transaction);
    if (mergedByKey.has(mergeKey)) {
      duplicates.push(transaction);
      continue;
    }

    mergedByKey.set(mergeKey, transaction);
    added.push(transaction);
  }

  return {
    merged: Array.from(mergedByKey.values()).sort(sortTransactionsDesc),
    added,
    duplicates
  };
};
