import { Transaction } from '../types';

// 요청하신 매핑 테이블에 따른 엄격한 변환 로직
// 엑셀 데이터에서 읽어오는 입금자/이금자 이름 매핑 로직
export const mapContent = (raw: string): string => {
  const normalized = raw.trim();

  // 1. 특수 규칙 (가장 먼저 체크)
  if (normalized.includes("월금결산") || normalized.includes("정산")) return "@정산";
  if (normalized.includes("모임") || normalized.includes("경비")) return "!정규모임";

  // 2. 회원명 매핑 (괄호, 추가 표기 등 포함해서 매핑)
  const nameMappings: Record<string, string> = {
    // 기본 회원명
    "배정길": "배정길",
    "배정길(이금자)": "배정길",
    "배정길(입금자)": "배정길",

    // 김봉철 관련
    "김봉철(성찬)": "김봉철",
    "김봉철(이자)": "김봉철",
    "김봉철(입금자)": "김봉철",

    // 정미숙 → 이한욱 (실제 입금자)
    "정미숙": "이한욱",
    "정미숙(입금자)": "이한욱",

    // 김봉정 관련
    "김봉정계비": "김봉정",
    "김봉정(계비)": "김봉정",
    "김봉정(관리자)": "김봉정",

    // 이해경 관련
    "이해경": "이해경",
    "이혜경": "이해경",
    "이해경(루매)": "이해경",
    "이해경(입금자)": "이해경",

    // 기타
    "이자(배정길)": "배정길",
    "이자(김봉철)": "김봉철",
    "이자(이한욱)": "이한욱",
  };

  // 3. 정확히 일치하는 매핑 먼저 확인
  for (const [key, value] of Object.entries(nameMappings)) {
    if (normalized === key) return value;
  }

  // 4. 포함하는 매핑 확인
  for (const [key, value] of Object.entries(nameMappings)) {
    if (normalized.includes(key)) return value;
  }

  // 5. 기본 회원명 포함 확인
  const names = ["배정길", "황상호", "이한욱", "김봉철", "김봉정", "이해경", "곽상태"];
  for (const name of names) {
    if (normalized.includes(name)) return name;
  }

  // 6. 이자/기타 처리
  if (normalized.includes("이금자")) return "배정길";
  if (normalized.includes("기타") || normalized.includes("부인")) return "기타(부인)";

  // 7. 매핑 실패 시 원본 반환
  return normalized;
};

// 날짜 파싱 (YYYY.MM.DD HH:mm -> YY.MM.DD)
const parseDate = (rawDate: string): string => {
  if (!rawDate) return "";
  try {
    const trimmed = rawDate.trim();
    // 2026.02.06 21:06 -> 2026.02.06 or 2026-02-06
    const datePart = trimmed.split(' ')[0].replace(/-/g, '.');
    const parts = datePart.split('.');

    if (parts.length >= 3) {
      const yearStr = parts[0].trim();
      const monthStr = parts[1].trim();
      const dayStr = parts[2].trim();

      // Check if they are numeric
      if (!/^\d+$/.test(yearStr) || !/^\d+$/.test(monthStr) || !/^\d+$/.test(dayStr)) {
        return "";
      }

      // 2026 -> 26
      const year = yearStr.length === 4 ? yearStr.slice(2) : yearStr;
      const month = monthStr.padStart(2, '0');
      const day = dayStr.padStart(2, '0');
      return `${year}.${month}.${day}`;
    }
    return ""; // Invalid date format for our ledger
  } catch (e) {
    return rawDate;
  }
};

export const parseTransactionTime = (rawDate: string): string => {
  const match = String(rawDate || '').trim().match(
    /\d{2,4}[.\-/]\d{1,2}[.\-/]\d{1,2}\s+(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?/
  );

  if (!match) return '';

  const [, hour, minute = '0', second] = match;
  return [
    hour.padStart(2, '0'),
    minute.padStart(2, '0'),
    second ? second.padStart(2, '0') : ''
  ].filter(Boolean).join(':');
};

// 숫자 파싱
const parseMoney = (raw: string): number => {
  if (!raw) return 0;
  const clean = raw.toString().replace(/,/g, '').trim();
  return parseInt(clean, 10) || 0;
};

const normalizeKeyPart = (value: string | number | undefined): string => {
  return String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
};

const buildTimestampSeed = (rawDate: string): string => {
  const trimmed = rawDate.trim();
  const match = trimmed.match(
    /(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:\s+(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?)?/
  );

  if (!match) return '';

  let [, year, month, day, hour = '0', minute = '0', second = '0'] = match;
  if (year.length === 2) {
    year = `20${year}`;
  }

  return `${year}${month.padStart(2, '0')}${day.padStart(2, '0')}${hour.padStart(2, '0')}${minute.padStart(2, '0')}${second.padStart(2, '0')}`;
};

const hashStringToInt = (value: string): number => {
  let hash = 0;

  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) % 100000;
  }

  return hash;
};

export const getTransactionMergeKey = (
  transaction: Pick<Transaction, 'date' | 'content' | 'rawContent' | 'withdrawal' | 'deposit' | 'memo'> & { transactionTime?: string }
): string => {
  const normalizedDate = parseDate(String(transaction.date ?? '')) || normalizeKeyPart(transaction.date);
  const sourceContent = String(transaction.content || transaction.rawContent || '').trim();
  const canonicalContent = mapContent(sourceContent);

  return [
    normalizeKeyPart(normalizedDate),
    normalizeKeyPart(canonicalContent),
    transaction.withdrawal ?? 0,
    transaction.deposit ?? 0,
    normalizeKeyPart(transaction.memo ?? '')
  ].join('|');
};

export const getTransactionDateTimeValue = (transaction: Transaction): number => {
  const dateMatch = String(transaction.date || '').match(/(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!dateMatch) {
    return 0;
  }

  let [, year, month, day] = dateMatch;
  if (year.length === 2) {
    year = `20${year}`;
  }

  const timeSource = transaction.transactionTime || parseTransactionTime(transaction.date);
  const timeMatch = String(timeSource || '').match(/(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?/);
  const hour = timeMatch?.[1] || '0';
  const minute = timeMatch?.[2] || '0';
  const second = timeMatch?.[3] || '0';

  return Number(
    `${year}${month.padStart(2, '0')}${day.padStart(2, '0')}${hour.padStart(2, '0')}${minute.padStart(2, '0')}${second.padStart(2, '0')}`
  );
};

export const compareTransactionsDesc = (left: Transaction, right: Transaction): number => {
  const timeDiff = getTransactionDateTimeValue(right) - getTransactionDateTimeValue(left);
  if (timeDiff !== 0) {
    return timeDiff;
  }

  const leftIsBankNo = left.id > 0 && left.id < 1000000;
  const rightIsBankNo = right.id > 0 && right.id < 1000000;
  if (leftIsBankNo && rightIsBankNo) {
    return left.id - right.id;
  }

  return right.id - left.id;
};

const buildStableTransactionId = (
  rawDate: string,
  rawContent: string,
  withdrawal: number,
  deposit: number,
  balance: number
): number => {
  const normalizedDate = parseDate(rawDate) || rawDate.trim();
  const mergeKey = getTransactionMergeKey({
    date: normalizedDate,
    content: mapContent(rawContent.trim()),
    rawContent: rawContent.trim(),
    withdrawal,
    deposit,
    memo: ''
  });
  const timestampSeed = buildTimestampSeed(rawDate);
  const hashSeed = hashStringToInt(`${mergeKey}|${rawDate}`) % 100;
  const numericId = Number(timestampSeed || '10000000000000') * 100 + hashSeed;

  if (Number.isSafeInteger(numericId) && numericId > 0) {
    return numericId;
  }

  return hashStringToInt(`${mergeKey}|fallback`) + 1000000000;
};

export const processExcelData = (pastedData: string): Transaction[] => {
  const lines = pastedData.trim().split('\n');
  const transactions: Transaction[] = [];

  // 엑셀 컬럼 구조 대응:
  // No | 거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액 | 거래후 잔액 | 취급기관

  lines.forEach((line) => {
    const cols = line.split('\t');

    // 데이터 유효성 검사 (최소 5개 컬럼 이상)
    if (cols.length < 5) return;

    // 헤더 행 Skip
    const lineStr = line.replace(/\s/g, '');
    if (lineStr.includes('거래일시') || lineStr.includes('No.')) return;

    let dateRaw = "";
    let contentRaw = "";
    let withdrawalRaw = "";
    let depositRaw = "";
    let balanceRaw = "";
    let idRaw = "";

    // 포맷 판별
    // 1. 은행사 수출 포맷 (No | 거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액 | 거래후 잔액)
    // 2. 사용자 스크린샷 포맷 (월별 | 월 | 거래일시2 | 내용 | 지출 | 지입 | 잔액 | 구분 | 비고2)
    // 3. 신규 테이블 입력 포맷 (월별 | 월 | 내용 | 지출 | 지입 | 잔액 | 구분 | 비고2)

    // Heuristic: If cols[2] looks like a date (contains - or . and is numeric-ish)
    const isScreenshotFormat = cols[2] && (cols[2].includes('-') || (cols[2].includes('.') && cols[2].split('.').length >= 3));
    const isNewTableFormat = cols.length >= 8 && /^\d+$/.test(cols[0]?.trim() || "") && /^\d+$/.test(cols[1]?.trim() || "") && !isScreenshotFormat;

    if (isNewTableFormat) {
      const month = cols[0].trim().padStart(2, '0');
      const day = cols[1].trim().padStart(2, '0');
      const currentYear = new Date().getFullYear().toString().slice(2);
      dateRaw = `${currentYear}.${month}.${day}`;
      contentRaw = cols[2];
      withdrawalRaw = cols[3];
      depositRaw = cols[4];
      balanceRaw = cols[5];
      idRaw = (Date.now() + Math.random()).toString();
    } else if (isScreenshotFormat) {
      dateRaw = cols[2];
      contentRaw = cols[3];
      withdrawalRaw = cols[4];
      depositRaw = cols[5];
      balanceRaw = cols[6];
      idRaw = (Date.now() + Math.random()).toString();
    } else {
      idRaw = cols[0];
      dateRaw = cols[1];
      contentRaw = cols[3] || cols[2];
      withdrawalRaw = cols[4];
      depositRaw = cols[5];
      balanceRaw = cols[6];
    }

    const date = parseDate(dateRaw);
    if (!date) return;

    const withdrawal = parseMoney(withdrawalRaw);
    const deposit = parseMoney(depositRaw);
    const balance = parseMoney(balanceRaw);
    const transactionTime = parseTransactionTime(dateRaw);

    if (withdrawal === 0 && deposit === 0 && balance === 0) return;

    const rawContent = contentRaw || "";
    const mappedContent = mapContent(rawContent);

    const hasExplicitStableId = !isNewTableFormat && !isScreenshotFormat && !transactionTime && /^\d+(\.\d+)?$/.test(idRaw.trim());
    const id = hasExplicitStableId
      ? parseFloat(idRaw)
      : buildStableTransactionId(dateRaw, rawContent, withdrawal, deposit, balance);

    transactions.push({
      id,
      date,
      transactionTime: transactionTime || undefined,
      rawContent: rawContent.trim(),
      content: mappedContent,
      withdrawal,
      deposit,
      balance
    });
  });

  // 날짜 기준 내림차순 정렬
  return transactions.sort(compareTransactionsDesc);
};
