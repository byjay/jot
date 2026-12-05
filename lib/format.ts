export const won = (value: number | null | undefined, withSign = false) => {
  const n = Number(value || 0);
  const abs = Math.abs(n).toLocaleString('ko-KR');
  const sign = withSign && n > 0 ? '+' : n < 0 ? '-' : '';
  return `${sign}${abs}원`;
};

export const compactWon = (value: number) => {
  const n = Math.abs(Number(value || 0));
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1).replace('.0', '')}억`;
  if (n >= 10_000) return `${Math.round(n / 10_000).toLocaleString('ko-KR')}만`;
  return n.toLocaleString('ko-KR');
};

export const numberOnly = (value: string) => Number(String(value).replace(/[^0-9-]/g, '')) || 0;

const pad = (n: number) => String(n).padStart(2, '0');

export interface ParsedDate {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  key: string; // YYYY-MM-DD
  source: string;
}

export const parseTxDate = (value?: string | null): ParsedDate | null => {
  if (!value) return null;
  const text = String(value).trim();
  const match = text.match(/(\d{2,4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (!match) return null;
  let year = Number(match[1]);
  if (year < 100) year += 2000;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!month || !day) return null;
  const timeMatch = text.match(/(\d{1,2}):(\d{1,2})/);
  return {
    year,
    month,
    day,
    hour: timeMatch ? Number(timeMatch[1]) : 0,
    minute: timeMatch ? Number(timeMatch[2]) : 0,
    key: `${year}-${pad(month)}-${pad(day)}`,
    source: text,
  };
};

export const txTimestamp = (date?: string | null, time?: string | null) => {
  const parsed = parseTxDate(date);
  if (!parsed) return 0;
  let hour = parsed.hour;
  let minute = parsed.minute;
  const t = (time || parsed.source).match(/(\d{1,2}):(\d{1,2})/);
  if (time && t) {
    hour = Number(t[1]);
    minute = Number(t[2]);
  }
  return new Date(parsed.year, parsed.month - 1, parsed.day, hour, minute).getTime();
};

export const monthKey = (date?: string | null) => {
  const p = parseTxDate(date);
  return p ? p.key.slice(0, 7) : '';
};

export const formatDotDate = (value?: string | null) => {
  const p = parseTxDate(value);
  if (!p) return value || '-';
  return `${p.year}.${pad(p.month)}.${pad(p.day)}`;
};

export const formatShortDate = (value?: string | null) => {
  const p = parseTxDate(value);
  if (!p) return value || '-';
  return `${String(p.year).slice(2)}.${pad(p.month)}.${pad(p.day)}`;
};

export const formatDateWithWeekday = (value?: string | null) => {
  const p = parseTxDate(value);
  if (!p) return value || '-';
  const d = new Date(p.year, p.month - 1, p.day);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${p.year}.${pad(p.month)}.${pad(p.day)} (${days[d.getDay()]})`;
};

export const formatTime = (value?: string | null) => {
  if (!value) return '';
  const m = String(value).match(/(\d{1,2}):(\d{1,2})/);
  return m ? `${pad(Number(m[1]))}:${pad(Number(m[2]))}` : '';
};

export const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export const kstNow = () =>
  new Date(Date.now() + 9 * 60 * 60 * 1000);

export const relativeTime = (timestamp?: number | null) => {
  if (!timestamp) return '';
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}일 전`;
  const d = new Date(timestamp);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export const monthLabel = (key: string) => {
  const [year, month] = key.split('-');
  return `${Number(year)}년 ${Number(month)}월`;
};

export const clampText = (value: string, length = 60) =>
  value.length > length ? `${value.slice(0, length)}…` : value;

export const safeJsonParse = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};
