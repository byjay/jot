import type { MeetingSplitMap, Member, Transaction } from './types';
import { monthKey, parseTxDate, txTimestamp } from './format';

export const CONTENT_ALIASES: Record<string, string> = {
  김봉정계비: '김봉정',
  김봉정: '김봉정',
  배정길: '배정길',
  이금자: '배정길',
  '김봉철(성찬)': '김봉철',
  김봉철: '김봉철',
  이한욱: '이한욱',
  이해경: '이해경',
  곽상태: '곽상태',
  황상호: '황상호',
};

export const normalizeMember = (value: string) => {
  const text = String(value || '').trim();
  if (CONTENT_ALIASES[text]) return CONTENT_ALIASES[text];
  for (const [alias, name] of Object.entries(CONTENT_ALIASES)) {
    if (text.includes(alias)) return name;
  }
  return text;
};

export const sortDesc = (rows: Transaction[]) =>
  [...rows].sort((a, b) => {
    const diff = txTimestamp(b.date, b.transactionTime) - txTimestamp(a.date, a.transactionTime);
    return diff !== 0 ? diff : Number(b.id || 0) - Number(a.id || 0);
  });

export const sortAsc = (rows: Transaction[]) => sortDesc(rows).reverse();

export interface MonthBucket {
  key: string;
  label: string;
  deposit: number;
  withdrawal: number;
  net: number;
  endBalance: number;
  count: number;
}

export const monthlyBuckets = (txs: Transaction[]): MonthBucket[] => {
  const map = new Map<string, MonthBucket>();
  for (const tx of sortAsc(txs)) {
    const key = monthKey(tx.date);
    if (!key) continue;
    const bucket =
      map.get(key) ||
      ({
        key,
        label: `${Number(key.slice(2, 4))}.${key.slice(5, 7)}`,
        deposit: 0,
        withdrawal: 0,
        net: 0,
        endBalance: 0,
        count: 0,
      } as MonthBucket);
    bucket.deposit += Number(tx.deposit || 0);
    bucket.withdrawal += Number(tx.withdrawal || 0);
    bucket.net = bucket.deposit - bucket.withdrawal;
    bucket.endBalance = Number(tx.balance || bucket.endBalance);
    bucket.count += 1;
    map.set(key, bucket);
  }
  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
};

export const latestBalance = (txs: Transaction[]) => {
  const sorted = sortDesc(txs);
  return sorted.length ? Number(sorted[0].balance || 0) : 0;
};

export const monthTransactions = (txs: Transaction[], key: string) =>
  sortDesc(txs).filter((tx) => monthKey(tx.date) === key);

export const buildYearOptions = (txs: Transaction[]) => {
  const years = new Set<string>();
  for (const tx of txs) {
    const p = parseTxDate(tx.date);
    if (p) years.add(String(p.year));
  }
  years.add(String(new Date().getFullYear()));
  return Array.from(years).sort().reverse();
};

export interface MemberPayment {
  member: string;
  paid: number;
  target: number;
  status: 'paid' | 'partial' | 'unpaid' | 'absent';
  note?: string;
}

export const memberPayments = (
  members: Member[],
  txs: Transaction[],
  month: string,
  splits: MeetingSplitMap = {},
): MemberPayment[] => {
  const split = splits[month];
  const baseTarget = split?.baseAmount || 30_000;
  const names = members.length
    ? members.map((m) => m.name)
    : Object.keys(CONTENT_ALIASES).filter((n) => !CONTENT_ALIASES[n] || CONTENT_ALIASES[n] === n);

  return names.map((name) => {
    const splitMember = split?.members?.[name];
    if (splitMember) {
      return {
        member: name,
        paid: splitMember.amount,
        target: splitMember.targetAmount,
        status: splitMember.status === 'absent' ? 'absent' : splitMember.status === 'paid' ? 'paid' : splitMember.amount > 0 ? 'partial' : 'unpaid',
        note: splitMember.note,
      };
    }
    const paid = txs
      .filter((tx) => monthKey(tx.date) === month)
      .filter((tx) => Number(tx.deposit || 0) > 0)
      .filter((tx) => {
        const haystack = `${tx.rawContent || ''} ${tx.content || ''} ${tx.memo || ''}`;
        return haystack.includes(name) || name.includes(String(tx.content || '').replace(/계비|입금자|관리자/g, ''));
      })
      .reduce((sum, tx) => sum + Number(tx.deposit || 0), 0);
    return {
      member: name,
      paid,
      target: baseTarget,
      status: paid >= baseTarget ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
    };
  });
};

export const completionRate = (rows: MemberPayment[]) => {
  const counted = rows.filter((r) => r.status !== 'absent');
  if (!counted.length) return { done: 0, total: 0, rate: 0 };
  const done = counted.filter((r) => r.status === 'paid').length;
  return { done, total: counted.length, rate: Math.round((done / counted.length) * 100) };
};

export type ExpenseCategory = '식비' | '모임비용' | '교통' | '기타';

export const categorize = (tx: Transaction): ExpenseCategory => {
  const text = `${tx.content || ''} ${tx.memo || ''} ${tx.rawContent || ''}`;
  if (/식당|식비|고기|회|밥|카페|식사|감자탕|갈비|술|참치|한우|음식/.test(text)) return '식비';
  if (/모임|정규|갹출|각출|정산|펜션|숙소/.test(text)) return '모임비용';
  if (/택시|주유|주차|버스|기차|KTX|교통/.test(text)) return '교통';
  return '기타';
};

export const expenseBreakdown = (txs: Transaction[]) => {
  const map = new Map<ExpenseCategory, number>();
  for (const tx of txs) {
    const amount = Number(tx.withdrawal || 0);
    if (!amount) continue;
    const category = categorize(tx);
    map.set(category, (map.get(category) || 0) + amount);
  }
  return Array.from(map.entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

export interface ContributionRow {
  member: string;
  total: number;
  count: number;
  lastDate?: string;
}

export const isContribution = (tx: Transaction) =>
  /갹출|각출|모임정산|정산입금/.test(`${tx.content || ''} ${tx.memo || ''} ${tx.rawContent || ''}`);

export const contributions = (txs: Transaction[], key?: string): ContributionRow[] => {
  const map = new Map<string, ContributionRow>();
  for (const tx of txs) {
    if (!isContribution(tx)) continue;
    if (key && monthKey(tx.date) !== key) continue;
    const member = normalizeMember(tx.content || tx.rawContent || '기타');
    const row = map.get(member) || { member, total: 0, count: 0 };
    row.total += Number(tx.deposit || 0) || Number(tx.withdrawal || 0);
    row.count += 1;
    if (!row.lastDate) row.lastDate = tx.date;
    map.set(member, row);
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
};

export const monthlyContributionTotals = (txs: Transaction[]) => {
  const map = new Map<string, number>();
  for (const tx of txs) {
    if (!isContribution(tx)) continue;
    const key = monthKey(tx.date);
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + Number(tx.deposit || 0));
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, value]) => ({ key, label: `${Number(key.slice(2, 4))}.${key.slice(5, 7)}`, value }));
};

export const ledgerRange = (txs: Transaction[]) => {
  const dates = txs.map((tx) => tx.date).filter(Boolean);
  if (!dates.length) return '-';
  const sorted = dates.sort((a, b) => txTimestamp(a) - txTimestamp(b));
  return `${sorted[0]} ~ ${sorted[sorted.length - 1]}`;
};

export const MERGE_KEYS = (tx: Transaction) =>
  `${parseTxDate(tx.date)?.key || tx.date}|${tx.transactionTime || ''}|${Number(tx.deposit || 0)}|${Number(tx.withdrawal || 0)}|${Number(tx.balance || 0)}|${tx.content || ''}`;
