import { Transaction, Notice, Receipt } from '../types';

// =========================================================================
// [localStorage] Implementation (No Firebase)
// =========================================================================

const STORAGE_KEYS = {
    LEDGER: 'jot_ledger',
    NOTICES: 'jot_notices',
    RECEIPTS: 'jot_receipts'
};

const API_URL = '/api/storage';

// === HELPER: API CALLS ===
const fetchFromCloudflare = async (key: string) => {
    try {
        const res = await fetch(`${API_URL}?key=${key}`);
        if (!res.ok) return [];
        return await res.json();
    } catch (e) {
        console.error(`Load error for ${key}:`, e);
        return [];
    }
};

const saveToCloudflare = async (key: string, data: any) => {
    try {
        await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key, value: data })
        });
    } catch (e) {
        console.error(`Save error for ${key}:`, e);
    }
};

// === LEDGER (장부) ===
export const listenToLedger = (callback: (data: Transaction[]) => void) => {
    // 1. Load initial
    fetchFromCloudflare(STORAGE_KEYS.LEDGER).then(callback);

    // 2. Poll for updates (simple sync mechanism)
    const interval = setInterval(() => {
        fetchFromCloudflare(STORAGE_KEYS.LEDGER).then((data) => {
            if (data && Array.isArray(data)) callback(data);
        });
    }, 2000); // 2초마다 동기화

    return () => clearInterval(interval);
};

export const saveLedger = async (transactions: Transaction[]) => {
    // Optimistic update (Client side view could be updated immediately by caller, but here we just save)
    await saveToCloudflare(STORAGE_KEYS.LEDGER, transactions);
};

// === NOTICES (공지사항) ===
export const listenToNotices = (callback: (data: Notice[]) => void) => {
    fetchFromCloudflare(STORAGE_KEYS.NOTICES).then(callback);

    const interval = setInterval(() => {
        fetchFromCloudflare(STORAGE_KEYS.NOTICES).then((data) => {
            if (data && Array.isArray(data)) callback(data);
        });
    }, 2000);

    return () => clearInterval(interval);
};

export const saveNotices = async (notices: Notice[]) => {
    await saveToCloudflare(STORAGE_KEYS.NOTICES, notices);
};

// === RECEIPTS (영수증) ===
export const listenToReceipts = (callback: (data: Receipt[]) => void) => {
    fetchFromCloudflare(STORAGE_KEYS.RECEIPTS).then(callback);

    const interval = setInterval(() => {
        fetchFromCloudflare(STORAGE_KEYS.RECEIPTS).then((data) => {
            if (data && Array.isArray(data)) callback(data);
        });
    }, 2000);

    return () => clearInterval(interval);
};

export const saveReceiptsList = async (receipts: Receipt[]) => {
    await saveToCloudflare(STORAGE_KEYS.RECEIPTS, receipts);
};

// 이미지 파일 업로드 (Mock - Base64)
// D1은 용량 제한이 작으므로 Base64 이미지를 많이 넣으면 터질 수 있음.
// 하지만 현재 "Cloudflare Only" 요구사항에 맞추려면 이 방법이 유일함 (R2 연동 없으면).
export const uploadReceiptImage = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
        reader.readAsDataURL(file);
    });
};

export const deleteReceiptImageObj = async (url: string) => {
    return Promise.resolve();
};
