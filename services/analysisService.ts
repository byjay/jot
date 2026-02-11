import { Transaction } from '../types';

export const MEMBERS_LIST = [
  "김봉철", "김봉정", "배정길", "이해경", "황상호", "곽상태", "이한욱", "기타(부인)"
];

const MONTHLY_FEE_RULES = (name: string) => name === '곽상태' ? 20000 : 30000;

/**
 * YY.MM.DD 형식의 날짜를 파싱하여 연도, 월, 일을 반환
 * @param dateStr - YY.MM.DD 형식의 날짜 문자열
 * @returns { year: number, month: number, day: number } 또는 null (파싱 실패 시)
 */
const parseTransactionDate = (dateStr: string) => {
  try {
    const parts = dateStr.split('.');
    if (parts.length < 2) return null;

    const yy = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    const dd = parts.length >= 3 ? parseInt(parts[2], 10) : 1;

    // YY 파싱: 00~30 → 2000~2030, 31~99 → 2031~2099
    // (2030년까지는 2000년대로, 그 이후도 2000년대로 처리)
    const year = 2000 + yy;

    if (isNaN(yy) || isNaN(mm) || isNaN(dd)) return null;
    if (yy < 0 || yy > 99 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

    return { year, month: mm, day: dd };
  } catch {
    return null;
  }
};

// Configurable start dates per member
const GET_START_DATE = (name: string) => {
  // 곽상태: 2025년 1월부터 계산
  if (name === '곽상태') return { year: 2025, month: 1 };
  // 그 외(김봉철 등): 2023년 1월부터 전체 반영
  return { year: 2023, month: 1 };
};

// 1. Calculate Total Unpaid (Cumulative Shortage for Popup)
export const calculateUnpaidStatus = (transactions: Transaction[]) => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  const unpaidData: { name: string; shortage: number; labels: string }[] = [];

  MEMBERS_LIST.forEach(member => {
    if (member === "기타(부인)") return;

    const { year: startYear, month: startMonth } = GET_START_DATE(member);
    const fee = MONTHLY_FEE_RULES(member);

    // 1. Calculate Expected Amount (from Member's Start Date to Now)
    let expectedMonths = 0;
    if (currentYear > startYear || (currentYear === startYear && currentMonth >= startMonth)) {
      expectedMonths = (currentYear - startYear) * 12 + (currentMonth - startMonth) + 1;
    }
    const expectedAmount = expectedMonths * fee;

    // 2. Calculate Paid Amount (Sum deposits on/after Start Date)
    const paidAmount = transactions.reduce((sum, t) => {
      if (t.content !== member || t.deposit <= 0) return sum;

      const parsedDate = parseTransactionDate(t.date);
      if (!parsedDate) return sum; // 파싱 실패 시 건너뜀

      const { year: txYear, month: txMonth } = parsedDate;

      // Only count payments made within the liability period
      if (txYear > startYear || (txYear === startYear && txMonth >= startMonth)) {
        return sum + t.deposit;
      }
      return sum;
    }, 0);

    const shortage = Math.max(0, expectedAmount - paidAmount);

    if (shortage > 0) {
      const unpaidMonthCount = Math.ceil(shortage / fee);
      const label = unpaidMonthCount === 1 ? '당월분' : `${unpaidMonthCount}개월분 미납`;

      unpaidData.push({
        name: member,
        shortage,
        labels: label
      });
    }
  });

  return unpaidData;
};

// 2. Get Month-by-Month Payment History for a Member (Grid View Logic)
// History Grid always shows data from 2023 for everyone to reflect "Entire Payment History"
export interface MonthlyStatus {
  year: number;
  month: number;
  label: string;
  amount: number;
  status: 'missed' | 'partial' | 'paid' | 'over';
  txs: Transaction[];
}

export const getMemberMonthlyHistory = (transactions: Transaction[], memberName: string): MonthlyStatus[] => {
  const history: MonthlyStatus[] = [];
  const fee = MONTHLY_FEE_RULES(memberName);

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  // Global visualization start date (2023.01)
  let y = 2023;
  let m = 1;

  while (y < currentYear || (y === currentYear && m <= currentMonth)) {
    // Format YY.MM
    const yearShort = String(y).slice(2);
    const monthStr = String(m).padStart(2, '0');
    const datePrefix = `${yearShort}.${monthStr}`;

    const monthTxs = transactions.filter(t =>
      t.content === memberName &&
      t.deposit > 0 &&
      t.date.startsWith(datePrefix)
    );

    const monthDeposit = monthTxs.reduce((sum, t) => sum + t.deposit, 0);

    let status: MonthlyStatus['status'] = 'missed';
    if (monthDeposit === 0) status = 'missed';
    else if (monthDeposit < fee) status = 'partial';
    else if (monthDeposit === fee) status = 'paid';
    else status = 'over';

    history.push({
      year: y,
      month: m,
      label: `${monthStr}월`,
      amount: monthDeposit,
      status,
      txs: monthTxs
    });

    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }

  return history.reverse();
};

// Logic for Yearly Chart
export const getYearlyData = (transactions: Transaction[], year: string) => {
  const filtered = year === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(year.slice(2)));

  const monthlyData = Array(12).fill(0).map(() => ({ deposit: 0, withdrawal: 0 }));

  filtered.forEach(t => {
    try {
      const parsedDate = parseTransactionDate(t.date);
      if (!parsedDate) return;

      const monthIdx = parsedDate.month - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        monthlyData[monthIdx].deposit += t.deposit;
        monthlyData[monthIdx].withdrawal += t.withdrawal;
      }
    } catch (e) {
      console.warn('[getYearlyData] Date parsing failed:', t.date, e);
    }
  });

  return monthlyData;
};

// Helper to determine category
const getCategory = (t: Transaction) => {
  const content = t.content;
  const memo = t.memo || "";

  if (content.includes('!정규모임') || content.includes('모임') || content.includes('회비') || content.includes('식비')) return '정규모임';

  // 경조사/부의/축의 등 경조사성 지출인 경우 메모가 있으면 메모를 세부 항목으로 사용
  if (content.includes('경조사') || content.includes('부의') || content.includes('축의') || content.includes('화환') || content.includes('조의')) {
    return memo || '경조사(기타)';
  }

  if (content.includes('숙소') || content.includes('호텔') || content.includes('펜션')) return '숙소비';
  return '기타';
};

// Logic for Expense Analysis with Year Filter
export const getExpenseData = (transactions: Transaction[], year: string) => {
  const expenseTx = transactions.filter(t => {
    if (t.withdrawal <= 0) return false;
    if (year === 'all') return true;
    return t.date.startsWith(year.slice(2));
  });

  const categories: Record<string, number> = {};

  expenseTx.forEach(t => {
    const cat = getCategory(t);
    categories[cat] = (categories[cat] || 0) + t.withdrawal;
  });

  return categories;
};

// Get detailed transactions for a specific category
export const getExpenseDetails = (transactions: Transaction[], year: string, category: string) => {
  return transactions.filter(t => {
    if (t.withdrawal <= 0) return false;
    if (year !== 'all' && !t.date.startsWith(year.slice(2))) return false;
    return getCategory(t) === category;
  });
};

/**
 * AI용 납부 현황 요약 텍스트 생성
 */
export const getPaymentSummaryForAI = (transactions: Transaction[], memberName: string) => {
  const history = getMemberMonthlyHistory(transactions, memberName);
  const unpaid = history.filter(h => h.status === 'missed' || h.status === 'partial');

  let summary = `회원명: ${memberName}\n`;
  summary += `최근 잔액: ₩${transactions.length > 0 ? transactions[0].balance.toLocaleString() : 0}\n\n`;

  if (unpaid.length === 0) {
    summary += `모든 회비를 정상적으로 납부하셨습니다.`;
  } else {
    summary += `[미납/부분납 내역]\n`;
    unpaid.forEach(u => {
      summary += `- ${u.year}년 ${u.month}월: ${u.status === 'missed' ? '미납' : '부분납 (₩' + u.amount.toLocaleString() + ')'}\n`;
    });
  }

  return summary;
};