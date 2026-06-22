import { Transaction, Notice, Receipt, Event } from '../types';
import { INITIAL_DATA, DATA_SYNC_DATE } from '../constants';
import { compareTransactionsDesc, getTransactionMergeKey } from './dataService';

// Cloudflare 배포 시, 실제 데이터 공유를 위해서는 
// 이 파일을 Cloudflare Worker API와 통신하도록 수정해야 합니다.
// 현재는 LocalStorage를 사용하여 데모 기능을 제공합니다.

const STORAGE_KEYS = {
  LEDGER: 'jot_ledger',
  NOTICES: 'jot_notices',
  RECEIPTS: 'jot_receipts',
  EVENTS: 'jot_events'
};

const LEDGER_MEMBER_NAMES = [
  '\uAE40\uBD09\uCCA0',
  '\uAE40\uBD09\uC815',
  '\uBC30\uC815\uAE30',
  '\uC774\uD61C\uACBD',
  '\uD669\uC0C1\uD638',
  '\uACFD\uC0C1\uD0DC',
  '\uC774\uD55C\uC6B1'
];

const FAMILY_NAME_MAP: Record<string, string> = {
  '박희정': '김봉철',  // 박희정 -> 김봉철
  '이금자': '배정길',  // 이금자 -> 배정길
  '정미숙': '이한욱',  // 정미숙 -> 이한욱
  '강귀선': '김봉정',  // 강귀선 -> 김봉정
  '이혜경': '이해경',  // 이혜경 -> 이해경
};


const REGULAR_MEETING_LABEL = '!\uC815\uADDC\uBAA8\uC784';
const CONDOLENCE_LABEL = '!\uACBD\uC870\uC0AC';
const REGULAR_FEE_MEMO = '\uC815\uADDC\uC9C0\uC785';

const normalizeText = (value?: string | null) =>
  String(value ?? '').replace(/\s+/g, '').trim();

const detectMemberName = (value?: string | null) => {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) {
    return null;
  }

  // 1. 정규 회원명 체크
  const directMatch = LEDGER_MEMBER_NAMES.find((name) => {
    const normalizedName = normalizeText(name);
    return normalizedValue === normalizedName || normalizedValue.includes(normalizedName);
  });
  if (directMatch) return directMatch;

  // 2. 가족/대리 입금자 이름 체크 (박희정->김봉철, 이금자->배정길 등)
  for (const [familyName, memberName] of Object.entries(FAMILY_NAME_MAP)) {
    if (normalizedValue.includes(familyName)) {
      return memberName;
    }
  }

  return null;
};

const normalizeLedgerContent = (transaction: Transaction) => {
  const content = String(transaction.content ?? '').trim();
  const rawContent = String(transaction.rawContent ?? '').trim();
  const memo = String(transaction.memo ?? '').trim();
  const joined = `${content} ${rawContent} ${memo}`;

  const memberName = detectMemberName(rawContent) || detectMemberName(content);
  if (memberName) {
    return memberName;
  }

  if (joined.includes('\uACBD\uC870') || joined.includes('\uBD80\uCE5C\uC0C1') || joined.includes('\uBAA8\uCE5C\uC0C1') || joined.includes('\uAC1C\uC5C5') || joined.includes('\uC9D1\uB4E4\uC774')) {
    return CONDOLENCE_LABEL;
  }

  if (joined.includes('\uC815\uADDC') || joined.includes('\uBAA8\uC784') || joined.includes('\uC219\uC18C\uBE44') || joined.includes('\uD39C\uC158\uBE44') || joined.includes('\uC2DD\uBE44')) {
    return REGULAR_MEETING_LABEL;
  }

  if (content.includes('\uFFFD') && rawContent) {
    return rawContent;
  }

  return content;
};

const normalizeLedgerTransactions = (transactions: Transaction[]) =>
  transactions.map((transaction) => {
    const normalizedContent = normalizeLedgerContent(transaction);
    const rawContent = String(transaction.rawContent ?? '').trim();
    const currentMemo = String(transaction.memo ?? '').trim();
    const memberName = detectMemberName(rawContent) || detectMemberName(normalizedContent);
    const shouldMarkRegularFee = Boolean(
      memberName &&
      transaction.deposit > 0 &&
      (
        rawContent.includes('\uACC4\uBE44') ||
        rawContent.includes('\uD68C\uBE44') ||
        rawContent.includes('\uB0A9\uBD80') ||
        rawContent.includes('\uC785\uAE08') ||
        rawContent.includes('\uC1A1\uAE08') ||
        (!currentMemo && [10000, 20000, 30000].includes(Number(transaction.deposit || 0)))
      )
    );

    return {
      ...transaction,
      content: normalizedContent,
      memo: shouldMarkRegularFee ? REGULAR_FEE_MEMO : transaction.memo
    };
  });

const sortTransactionsDesc = compareTransactionsDesc;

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

  return normalizeLedgerTransactions(Array.from(merged.values())).sort(sortTransactionsDesc);
};

// === LEDGER ===
// INITIAL_DATA(constants.ts)가 항상 기본 장부 — DB/localStorage는 추가분만 병합
// INITIAL_DATA 기준일 이후의 날짜만 DB/localStorage에서 병합
const getDataSyncCutoff = () => {
  // DATA_SYNC_DATE: '2026-03-31 17:30' -> '26.03.31'
  const parts = DATA_SYNC_DATE.split(/[\s-]/);
  if (parts.length >= 3) {
    const yy = parts[0].length === 4 ? parts[0].slice(2) : parts[0];
    return yy + '.' + parts[1] + '.' + parts[2];
  }
  return '99.12.31';
};

const isEntryAfterSync = (tx: Transaction) => {
  // INITIAL_DATA의 ID 범위(1~999)보다 큰 ID는 사용자 추가 항목
  if (tx.id > 999) {
    // DB에서 가져온 구 데이터는 날짜로 필터
    const cutoff = getDataSyncCutoff();
    return tx.date > cutoff;
  }
  return false;
};

export const getLedger = async (): Promise<Transaction[]> => {
  const localData = localStorage.getItem(STORAGE_KEYS.LEDGER);
  const localLedger: Transaction[] = localData ? JSON.parse(localData) : [];

  // 🔴 명시적으로 제거해야 할 항목들 (D1에만 있는 중복/오류 항목)
  const blacklist = [
    { id: 307, date: '26.05.26' },  // 3대서가밀면
    { id: 292, date: '26.04.17' },  // 씨유(CU)정관이지
  ];

  try {
    const res = await fetch('/api/ledger');
    if (!res.ok) throw new Error("Failed to fetch ledger");
    const data = await res.json() as Transaction[];

    // D1 DB에서 가져온 데이터를 블랙리스트로 필터링
    const filteredData = data.filter(t =>
      !blacklist.some(bl => t.id === bl.id && t.date === bl.date)
    );

    // LocalStorage 데이터(localLedger)는 사용자가 수동으로 추가한 항목(id > 999)만 필터링하여 병합에 반영
    const newLocalEntries = localLedger.filter(tx => tx.id > 999);

    const canonicalLedger = mergeLedgerTransactions(INITIAL_DATA, filteredData, newLocalEntries);
    localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(canonicalLedger));
    return canonicalLedger;
  } catch (err) {
    console.error("Ledger fetch error:", err);
    const newLocalEntries = localLedger.filter(tx => tx.id > 999);
    const mergedLedger = mergeLedgerTransactions(INITIAL_DATA, newLocalEntries);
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
const normalizeReceiptRecord = (receipt: Receipt): Receipt => ({
  id: Number(receipt.id || Date.now()),
  name: String(receipt.name || '').trim(),
  user: String(receipt.user || '').trim(),
  date: String(receipt.date || '').trim(),
  dataUrl: String(receipt.dataUrl || '').trim(),
  amount: Number(receipt.amount || 0),
  items: String(receipt.items || '').trim(),
  purchaseDate: String(receipt.purchaseDate || '').trim(),
  category: String(receipt.category || '기타').trim() || '기타',
  analyzed: Boolean(receipt.analyzed),
  merchant: String(receipt.merchant || '').trim(),
});

const getReceiptIdentity = (receipt: Receipt) => {
  const normalized = normalizeReceiptRecord(receipt);
  if (normalized.dataUrl) {
    return `${normalized.user}::${normalized.dataUrl}`;
  }

  return `${normalized.user}::${normalized.name}::${normalized.purchaseDate || normalized.date}`;
};

const preferReceiptRecord = (current: Receipt, incoming: Receipt) => {
  if (!current.dataUrl && incoming.dataUrl) {
    return incoming;
  }

  if (!current.analyzed && incoming.analyzed) {
    return incoming;
  }

  if (!current.amount && incoming.amount) {
    return incoming;
  }

  if (String(current.items || '').length < String(incoming.items || '').length) {
    return incoming;
  }

  return incoming.id >= current.id ? incoming : current;
};

const dedupeReceipts = (receipts: Receipt[]) => {
  const deduped = new Map<string, Receipt>();

  for (const receipt of receipts.map(normalizeReceiptRecord)) {
    const key = getReceiptIdentity(receipt);
    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, receipt);
      continue;
    }

    deduped.set(key, preferReceiptRecord(existing, receipt));
  }

  return Array.from(deduped.values()).sort((left, right) => right.id - left.id);
};

const mergeReceipts = (...groups: Receipt[][]) => dedupeReceipts(groups.flat());

const fetchReceiptsFromServer = async (): Promise<Receipt[]> => {
  const res = await fetch('/api/receipts');
  if (!res.ok) {
    throw new Error('Failed to fetch receipts');
  }

  const payload = await res.json() as Receipt[] | { data?: Receipt[] };
  return dedupeReceipts(Array.isArray(payload) ? payload : (payload.data || []));
};

const readLocalReceipts = (): Receipt[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.RECEIPTS);
    return data ? dedupeReceipts(JSON.parse(data) as Receipt[]) : [];
  } catch {
    return [];
  }
};

export const getReceipts = async (): Promise<Receipt[]> => {
  const localReceipts = readLocalReceipts();

  try {
    const remoteReceipts = await fetchReceiptsFromServer();
    const receipts = mergeReceipts(remoteReceipts, localReceipts);
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(receipts));
    return receipts;
  } catch (error) {
    console.error('Receipt fetch error:', error);
    return localReceipts;
  }
};

export const saveReceipt = async (receipt: Receipt): Promise<Receipt[]> => {
  const normalizedReceipt = normalizeReceiptRecord(receipt);
  const optimisticReceipts = mergeReceipts(readLocalReceipts(), [normalizedReceipt]);
  localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(optimisticReceipts));

  try {
    const res = await fetch('/api/receipts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(normalizedReceipt),
    });

    if (!res.ok) {
      throw new Error('Failed to save receipt');
    }

    const syncedReceipts = mergeReceipts(await getReceipts(), optimisticReceipts);
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(syncedReceipts));
    return syncedReceipts;
  } catch (error) {
    console.error('Receipt save error:', error);
    throw error;
  }
};

export const updateReceipt = async (receipt: Receipt, adminPassword: string): Promise<Receipt[]> => {
  const normalizedReceipt = normalizeReceiptRecord(receipt);
  const localReceipts = readLocalReceipts().filter((entry) => entry.id !== normalizedReceipt.id);
  const optimisticReceipts = mergeReceipts(localReceipts, [normalizedReceipt]);
  localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(optimisticReceipts));

  try {
    const res = await fetch('/api/receipts', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: adminPassword || '',
      },
      body: JSON.stringify(normalizedReceipt),
    });

    if (!res.ok) {
      throw new Error('Failed to update receipt');
    }

    const syncedReceipts = mergeReceipts(await getReceipts(), optimisticReceipts);
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(syncedReceipts));
    return syncedReceipts;
  } catch (error) {
    console.error('Receipt update error:', error);
    throw error;
  }
};

export const saveReceipts = async (receipts: Receipt[]) => {
  const pendingReceipts = mergeReceipts(readLocalReceipts(), receipts);
  localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(pendingReceipts));

  try {
    const serverReceipts = await fetchReceiptsFromServer().catch(() => []);
    const knownKeys = new Set(serverReceipts.map(getReceiptIdentity));

    for (const receipt of pendingReceipts) {
      const key = getReceiptIdentity(receipt);
      if (knownKeys.has(key)) {
        continue;
      }

      const res = await fetch('/api/receipts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(normalizeReceiptRecord(receipt)),
      });

      if (!res.ok) {
        throw new Error('Failed to save receipt');
      }

      knownKeys.add(key);
    }

    const syncedReceipts = mergeReceipts(await getReceipts(), pendingReceipts);
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(syncedReceipts));
    return syncedReceipts;
  } catch (error) {
    console.error('Receipt save error:', error);
    throw error;
  }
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
