import { Transaction, Notice, Receipt, Event } from '../types';
import { INITIAL_DATA } from '../constants';

// Cloudflare 배포 시, 실제 데이터 공유를 위해서는 
// 이 파일을 Cloudflare Worker API와 통신하도록 수정해야 합니다.
// 현재는 LocalStorage를 사용하여 데모 기능을 제공합니다.

const STORAGE_KEYS = {
  LEDGER: 'jot_ledger',
  NOTICES: 'jot_notices',
  RECEIPTS: 'jot_receipts',
  EVENTS: 'jot_events'
};

// === LEDGER ===
export const getLedger = async (): Promise<Transaction[]> => {
  try {
    const res = await fetch('/api/ledger');
    if (!res.ok) throw new Error("Failed to fetch ledger");
    const data = await res.json() as Transaction[];

    // If DB is empty, try to migrate from localStorage or use INITIAL_DATA
    if (data.length === 0) {
      const localData = localStorage.getItem(STORAGE_KEYS.LEDGER);
      const toMigrate = localData ? JSON.parse(localData) : INITIAL_DATA;
      await saveLedger(toMigrate, true);
      return toMigrate;
    }

    return data;
  } catch (err) {
    console.error("Ledger fetch error:", err);
    const data = localStorage.getItem(STORAGE_KEYS.LEDGER);
    return data ? JSON.parse(data) : INITIAL_DATA;
  }
};

export const saveLedger = async (transactions: Transaction[] | Transaction, migration: boolean = false, adminPassword?: string | null) => {
  try {
    const payload = migration
      ? { transactions, migration: true }
      : (Array.isArray(transactions) ? { transactions: transactions, migration: true } : transactions);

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
      if (Array.isArray(transactions)) {
        localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(transactions));
      }
    }
  } catch (err) {
    console.error("Ledger save error:", err);
    if (Array.isArray(transactions)) {
      localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(transactions));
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