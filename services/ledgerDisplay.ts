import type { Transaction } from '../types';

const SYSTEM_LABELS_WITH_MEMO_TITLE = new Set(['!경조사', '!정규모임']);

const trimText = (value?: string | null) => String(value ?? '').trim();

export const getLedgerTransactionTitle = (
  transaction: Pick<Transaction, 'content' | 'memo'>
) => {
  const content = trimText(transaction.content);
  const memo = trimText(transaction.memo);

  if (memo && SYSTEM_LABELS_WITH_MEMO_TITLE.has(content)) {
    return memo;
  }

  return content || memo;
};

export const getLedgerTransactionSubtitle = (
  transaction: Pick<Transaction, 'content' | 'rawContent' | 'memo'>
) => {
  const content = trimText(transaction.content);
  const rawContent = trimText(transaction.rawContent);
  const memo = trimText(transaction.memo);

  if (memo && SYSTEM_LABELS_WITH_MEMO_TITLE.has(content)) {
    return '';
  }

  if (memo) {
    return memo;
  }

  if (rawContent && rawContent !== content) {
    return rawContent;
  }

  return '';
};
