import { Transaction, Notice, Receipt, Event } from '../types';
import { INITIAL_DATA } from '../constants';
import { getTransactionMergeKey } from './dataService';

// Cloudflare 배포 시, 실제 데이터 공유를 위해서는 
// 이 파일을 Cloudflare Worker API와 통신하도록 수정해야 합니다.
// 현재는 LocalStorage를 사용하여 데모 기능을 제공합니다.

const STORAGE_KEYS = {
  LEDGER: 'jot_ledger',
  NOTICES: 'jot_notices',
  RECEIPTS: 'jot_receipts',
  EVENTS: 'jot_events'
};

const sortTransactionsDesc = (left: Transaction, right: Transaction) => {
  if (left.date === right.date) {
    return right.id - left.id;
  }

  return right.date.localeCompare(left.date);
};

const preferLedgerTransaction = (current: Transaction, incoming: Transaction) => {
  const currentMemo = String(current.memo || '').trim();
  const incomingMemo = String(incoming.memo || '').trim();

  if (!currentMemo && incomingMemo) {
    return incoming;
  }

  if (!current.balance && incoming.balance) {
    return incoming;
  }

  return incoming.id >= current.id ? incoming : current;
};

const mergeLedgerTransactions = (...groups: Transaction[][]): Transaction[] => {
  const merged = new Map<string, Transaction>();

  for (const group of groups) {
    for (const transaction of group) {
      const key = getTransactionMergeKey(transaction);
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, transaction);
        continue;
      }

      merged.set(key, preferLedgerTransaction(existing, transaction));
    }
  }

  return Array.from(merged.values()).sort(sortTransactionsDesc);
};

// === LEDGER ===
export const getLedger = async (): Promise<Transaction[]> => {
  const localData = localStorage.getItem(STORAGE_KEYS.LEDGER);
  const localLedger: Transaction[] = localData ? JSON.parse(localData) : [];

  try {
    const res = await fetch('/api/ledger');
    if (!res.ok) throw new Error("Failed to fetch ledger");
    const data = await res.json() as Transaction[];

    // If DB is empty, try to migrate from localStorage or use INITIAL_DATA
    if (data.length === 0) {
      const toMigrate = mergeLedgerTransactions(localLedger, INITIAL_DATA);
      await saveLedger(toMigrate, true);
      return toMigrate;
    }

    const canonicalLedger = mergeLedgerTransactions(data);
    localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(canonicalLedger));
    return canonicalLedger;
  } catch (err) {
    console.error("Ledger fetch error:", err);
    const mergedLedger = mergeLedgerTransactions(localLedger, INITIAL_DATA);
    localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(mergedLedger));
    return mergedLedger;
  }
};

export const saveLedger = async (transactions: Transaction[] | Transaction, migration: boolean = false, adminPassword?: string | null) => {
  try {
    const normalizedTransactions = Array.isArray(transactions)
      ? mergeLedgerTransactions(transactions)
      : transactions;

    const payload = migration
      ? { transactions: normalizedTransactions, migration: true }
      : (Array.isArray(normalizedTransactions) ? { transactions: normalizedTransactions, migration: true } : normalizedTransactions);

    const res = await fetch('/api/ledger', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': adminPassword || ''
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      // Sync back to localStorage as backup
      if (Array.isArray(normalizedTransactions)) {
        localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(normalizedTransactions));
      }
    }
  } catch (err) {
    console.error("Ledger save error:", err);
    if (Array.isArray(transactions)) {
      localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(mergeLedgerTransactions(transactions)));
    }
  }
};

// === NOTICES ===
export const getNotices = (): Notice[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.NOTICES);
    return data ? JSON.parse(data) : [{ id: 1, user: '관리자', content: '2025년 신년 모임 일정 안내', date: '2025.01.01', timestamp: Date.now() }];
  } catch {
    return [];
  }
};

export const saveNotices = async (notices: Notice[]) => {
  localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(notices));
};

// === RECEIPTS ===
export const getReceipts = (): Receipt[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.RECEIPTS);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const saveReceipts = async (receipts: Receipt[]) => {
  localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(receipts));
};

// Mock Upload for LocalStorage (Stores as Base64)
// Cloudflare R2 사용 시 이 부분을 Presigned URL 업로드 로직으로 변경하세요.
export const uploadReceiptImage = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        resolve(event.target.result as string);
      } else {
        reject(new Error("Failed to read file"));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// === EVENTS ===
export const getEvents = (): Event[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.EVENTS);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const saveEvents = async (events: Event[]) => {
  localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
};
