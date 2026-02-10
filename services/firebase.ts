import firebase from 'firebase/app';
import 'firebase/firestore';
import 'firebase/storage';
import { Transaction, Notice, Receipt } from '../types';

// =========================================================================
// [중요] Firebase 콘솔에서 프로젝트 생성 후 아래 설정을 교체하세요.
// =========================================================================
const firebaseConfig = {
  apiKey: "REPLACE_WITH_YOUR_API_KEY",
  authDomain: "REPLACE_WITH_YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_YOUR_PROJECT_ID",
  storageBucket: "REPLACE_WITH_YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "REPLACE_WITH_YOUR_SENDER_ID",
  appId: "REPLACE_WITH_YOUR_APP_ID"
};

let db: firebase.firestore.Firestore | null = null;
let storage: firebase.storage.Storage | null = null;

try {
  if (firebaseConfig.apiKey !== "REPLACE_WITH_YOUR_API_KEY") {
    // Initialize Firebase
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    } else {
      firebase.app(); // if already initialized, use that one
    }

    const app = firebase.app();
    db = app.firestore();
    storage = app.storage();
    console.log("Firebase initialized successfully");
  } else {
    console.warn("⚠️ Firebase 설정이 완료되지 않았습니다. 로컬 모드로 동작합니다.");
  }
} catch (e) {
  console.error("Firebase init error:", e);
}

export const isFirebaseReady = () => !!db;

// === LEDGER (장부) ===
export const listenToLedger = (callback: (data: Transaction[]) => void) => {
  if (!db) return () => {};
  return db.collection('db').doc('ledger').onSnapshot((doc) => {
    if (doc.exists && doc.data()?.transactions) callback(doc.data()!.transactions);
  });
};

export const saveLedger = async (transactions: Transaction[]) => {
  if (!db) return;
  await db.collection('db').doc('ledger').set({ transactions, updatedAt: new Date().toISOString() }, { merge: true });
};

// === NOTICES (공지사항) ===
export const listenToNotices = (callback: (data: Notice[]) => void) => {
  if (!db) return () => {};
  return db.collection('db').doc('notices').onSnapshot((doc) => {
    if (doc.exists && doc.data()?.list) callback(doc.data()!.list);
  });
};

export const saveNotices = async (notices: Notice[]) => {
  if (!db) return;
  await db.collection('db').doc('notices').set({ list: notices, updatedAt: new Date().toISOString() }, { merge: true });
};

// === RECEIPTS (영수증 - 이미지 + 데이터) ===
export const listenToReceipts = (callback: (data: Receipt[]) => void) => {
  if (!db) return () => {};
  return db.collection('db').doc('receipts').onSnapshot((doc) => {
    if (doc.exists && doc.data()?.list) callback(doc.data()!.list);
    else callback([]);
  });
};

// 영수증 리스트 정보 저장 (DB)
export const saveReceiptsList = async (receipts: Receipt[]) => {
  if (!db) return;
  await db.collection('db').doc('receipts').set({ list: receipts, updatedAt: new Date().toISOString() }, { merge: true });
};

// 이미지 파일 업로드 (Storage)
export const uploadReceiptImage = async (file: File): Promise<string> => {
  if (!storage) throw new Error("Storage not initialized");
  
  // 파일명 중복 방지를 위해 timestamp 추가
  const storageRef = storage.ref(`receipts/${Date.now()}_${file.name}`);
  const snapshot = await storageRef.put(file);
  return await snapshot.ref.getDownloadURL();
};

// 이미지 파일 삭제 (Storage) - 선택 사항 (구현 복잡도를 낮추기 위해 리스트에서만 삭제해도 됨)
export const deleteReceiptImageObj = async (url: string) => {
  if (!storage) return;
  try {
    const fileRef = storage.refFromURL(url);
    await fileRef.delete();
  } catch (e) {
    console.warn("Image delete failed (might verify later):", e);
  }
};