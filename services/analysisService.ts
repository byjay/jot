import { Transaction } from '../types';
import { NICKNAME_MAP } from './nicknameService';

export const MEMBERS_LIST = [
  "김봉철", "김봉정", "배정길", "이해경", "황상호", "곽상태", "이한욱", "기타(부인)"
];

const MONTHLY_FEE_RULES = (name: string) => name === '곽상태' ? 20000 : 30000;

// NICKNAME_MAP 재export
export { NICKNAME_MAP };

/**
 * 잔액 동적 계산 함수
 * 날짜 오름차순으로 정렬 후 입금-출금 누적 계산
 * 최신 거래의 balance가 최종 잔액이 됨
 * @param transactions - 거래 내역 배열
 * @returns balance가 재계산된 거래 내역 (날짜 내림차순)
 */
export const calculateBalances = (transactions: Transaction[]): Transaction[] => {
  // 복사본 생성 (원본 데이터 보존)
  const txs = [...transactions];

  // 날짜 기준 정렬 (오름차순: 가장 오래된 것부터)
  const sortedAsc = txs.sort((a, b) => {
    const dateA = parseTransactionDate(a.date);
    const dateB = parseTransactionDate(b.date);
    if (!dateA || !dateB) return b.id - a.id;

    const dateDiff = (dateA.year - dateB.year) ||
      (dateA.month - dateB.month) ||
      (dateA.day - dateB.day);

    if (dateDiff !== 0) return dateDiff;

    // 🔥 중요: 날짜가 같을 때 엑셀의 id(No)는 1, 2, 3... 식으로 최신이 번호가 작음. (과거가 번호가 큼)
    // 반면 타임스탬프 등 앱에서 기록한건 밀리초이므로 최신이 큰 id를 가짐.
    const aIsExcel = a.id < 1000000;
    const bIsExcel = b.id < 1000000;

    // 둘 다 엑셀 No. 이면 엑셀은 작은게 최신(1번이 최신). 즉 오름차순(과거->최신)으로 가려면 id가 큰게 먼저 와야 함
    if (aIsExcel && bIsExcel) return b.id - a.id;

    // 둘 다 타임스탬프면 타임스탬프는 작은게 과거(먼저 와야함)
    if (!aIsExcel && !bIsExcel) return a.id - b.id;

    // 엑셀(과거 데이터 마이그레이션)과 타임스탬프(새로앱에서작성)가 섞인 경우, 당연히 엑셀 데이터가 수동작성건보다 더 과거에 일어난 일일 확률이 높음.
    if (aIsExcel && !bIsExcel) return -1;
    if (!aIsExcel && bIsExcel) return 1;

    return a.id - b.id; // Fallback
  });

  // 누적 잔액 계산
  let runningBalance = 0;
  const withBalances = sortedAsc.map((tx, idx) => {
    if (idx === 0) {
      // 초기 잔액 보존 (없을 경우에만 계산)
      runningBalance = tx.balance || (tx.deposit - tx.withdrawal);
    } else {
      // 엑셀에서 넘어온 정확한 잔고값이 0이 아니라면, 앱 로직의 임의 누적계산을 덮어쓰고 엑셀 원본(진짜 잔고)을 동기화!
      if (tx.balance > 0 && Math.abs(tx.balance - (runningBalance + tx.deposit - tx.withdrawal)) > 0) {
        runningBalance = tx.balance;
      } else {
        runningBalance = runningBalance + tx.deposit - tx.withdrawal;
      }
    }
    return {
      ...tx,
      balance: runningBalance
    };
  });

  // 날짜 내림차순으로 재정렬 (최신이 위로)
  return withBalances.sort((a, b) => {
    const dateA = parseTransactionDate(a.date);
    const dateB = parseTransactionDate(b.date);
    if (!dateA || !dateB) return b.id - a.id;

    const dateDiff = (dateB.year - dateA.year) ||
      (dateB.month - dateA.month) ||
      (dateB.day - dateA.day);

    if (dateDiff !== 0) return dateDiff;

    const aIsExcel = a.id < 1000000;
    const bIsExcel = b.id < 1000000;

    // 내림차순(최신이 먼저): 둘 다 엑셀이면 No.가 작은게 최신이므로 a.id - b.id
    if (aIsExcel && bIsExcel) return a.id - b.id;
    // 둘 다 타임스탬프면 큰게 최신이므로 b.id - a.id
    if (!aIsExcel && !bIsExcel) return b.id - a.id;

    // 섞였을 때 (타임스탬프가 최신이니까 먼저 옴)
    if (aIsExcel && !bIsExcel) return 1;
    if (!aIsExcel && bIsExcel) return -1;

    return b.id - a.id; // Fallback
  });
};

/**
 * YY.MM.DD 형식의 날짜를 파싱하여 연도, 월, 일을 반환
 * @param dateStr - YY.MM.DD 형식의 날짜 문자열
 * @returns { year: number, month: number, day: number } 또는 null (파싱 실패 시)
 */
export const parseTransactionDate = (dateStr: string) => {
  try {
    if (!dateStr) return null;

    let year, month, day;

    if (dateStr.includes('.')) {
      // YY.MM.DD or YY.MM
      const parts = dateStr.split('.');
      if (parts.length < 2) return null;
      const yy = parseInt(parts[0], 10);
      year = yy < 100 ? 2000 + yy : yy;
      month = parseInt(parts[1], 10);
      day = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
    } else if (dateStr.includes('-')) {
      // YYYY-MM-DD or YY-MM-DD
      const parts = dateStr.split('-');
      if (parts.length < 2) return null;
      const yval = parseInt(parts[0], 10);
      year = yval < 100 ? 2000 + yval : yval;
      month = parseInt(parts[1], 10);
      day = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
    } else {
      return null;
    }

    if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    return { year, month, day };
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
  // 오늘 날짜를 기준으로 계산
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  const unpaidData: { name: string; shortage: number; labels: string }[] = [];

  MEMBERS_LIST.forEach(member => {
    if (member === "기타(부인)") return;

    const { year: startYear, month: startMonth } = GET_START_DATE(member);
    const fee = MONTHLY_FEE_RULES(member);

    // 기대 납부액 계산 (시작일부터 오늘까지)
    let expectedMonths = 0;
    if (currentYear >= startYear && currentMonth >= startMonth) {
      expectedMonths = (currentYear - startYear) * 12 + (currentMonth - startMonth) + 1;
    }
    const expectedAmount = expectedMonths * fee;

    // 마이그레이션 이전(2026년 2월까지) 기납부액 자동 계산 (엑셀 데이터 부재 보완)
    let basePaidMonths = 0;
    const migrationYear = 2026;
    const migrationMonth = 2;
    if (migrationYear > startYear || (migrationYear === startYear && migrationMonth >= startMonth)) {
      basePaidMonths = (migrationYear - startYear) * 12 + (migrationMonth - startMonth) + 1;
    }
    const basePaidAmount = basePaidMonths * fee;

    // 회원별 입금 내역 총합 (엑셀 전체 기간) + 마이그레이션 이전 인정 기납부액
    const totalDeposit = transactions
      .filter(t => t.content === member && t.deposit > 0)
      .reduce((sum, t) => sum + t.deposit, 0) + basePaidAmount;

    // 미납금 계산 (전체 기간)
    const totalShortage = Math.max(0, expectedAmount - totalDeposit);

    // 미납금 표시
    if (totalShortage > 0) {
      const unpaidMonthCount = Math.ceil(totalShortage / fee);
      const label = unpaidMonthCount === 1 ? '당월분' : `${unpaidMonthCount}개월분 미납`;

      unpaidData.push({
        name: member,
        shortage: totalShortage,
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
  status: 'missed' | 'partial' | 'paid' | 'over'; // missed(미납), partial(부분), paid(완납), over(초과)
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
    const yearShort = String(y).slice(2);
    const monthStr = String(m).padStart(2, '0');

    const monthTxs = transactions.filter(t => {
      if (t.content !== memberName || t.deposit <= 0) return false;
      const parsed = parseTransactionDate(t.date);
      return parsed && parsed.year === y && parsed.month === m;
    });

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

// Logic for Yearly Chart (single year, 12 months)
export const getYearlyData = (transactions: Transaction[], year: string) => {
  const filtered = year === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(year.slice(2)));

  const monthlyData = Array(12).fill(0).map(() => ({
    deposit: 0,
    withdrawal: 0,
    balance: 0
  }));

  const reversed = [...filtered].reverse();

  reversed.forEach(t => {
    try {
      const parsedDate = parseTransactionDate(t.date);
      if (!parsedDate) return;

      const monthIdx = parsedDate.month - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        monthlyData[monthIdx].deposit += t.deposit;
        monthlyData[monthIdx].withdrawal += t.withdrawal;
        monthlyData[monthIdx].balance = t.balance;
      }
    } catch (e) {
      console.warn('[getYearlyData] Date parsing failed:', t.date, e);
    }
  });

  return monthlyData;
};

/**
 * 전체 기간 타임라인 데이터 생성
 * year === 'all' 이면 전체 기간 (모든 년/월)
 * year === '2025' 등이면 해당 년도 12개월
 */
export const getTimelineData = (transactions: Transaction[], year: string) => {
  if (year !== 'all') {
    // 특정 연도: 기존 12개월 방식
    const data = getYearlyData(transactions, year);
    return {
      labels: Array.from({ length: 12 }, (_, i) => `${String(i + 1).padStart(2, '0')}월`),
      data
    };
  }

  // 전체 기간: 모든 년/월 타임라인 생성
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // 가장 오래된 거래 찾기
  let minYear = currentYear, minMonth = currentMonth;
  transactions.forEach(t => {
    const parsed = parseTransactionDate(t.date);
    if (parsed) {
      if (parsed.year < minYear || (parsed.year === minYear && parsed.month < minMonth)) {
        minYear = parsed.year;
        minMonth = parsed.month;
      }
    }
  });

  const labels: string[] = [];
  const data: { deposit: number; withdrawal: number; balance: number }[] = [];

  let y = minYear, m = minMonth;
  while (y < currentYear || (y === currentYear && m <= currentMonth)) {
    const yy = String(y).slice(2);
    const mm = String(m).padStart(2, '0');
    labels.push(`${yy}.${mm}`);
    data.push({ deposit: 0, withdrawal: 0, balance: 0 });
    m++;
    if (m > 12) { m = 1; y++; }
  }

  // 오름차순 순회로 월별 데이터 채우기
  const reversed = [...transactions].reverse();
  reversed.forEach(t => {
    const parsed = parseTransactionDate(t.date);
    if (!parsed) return;
    const yy = String(parsed.year).slice(2);
    const mm = String(parsed.month).padStart(2, '0');
    const key = `${yy}.${mm}`;
    const idx = labels.indexOf(key);
    if (idx >= 0) {
      data[idx].deposit += t.deposit;
      data[idx].withdrawal += t.withdrawal;
      data[idx].balance = t.balance; // 마지막 값이 기말 잔고
    }
  });

  return { labels, data };
};

/**
 * 월별 모임비 지출 타임라인 (년.월 기준)
 */
export const getMonthlyExpenseTimeline = (transactions: Transaction[], year: string) => {
  const timeline = getTimelineData(transactions, year);

  // 모임비(정규모임) 관련 지출만 따로 집계
  const meetingData = timeline.labels.map(() => 0);

  const filtered = year === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(year.slice(2)));

  filtered.forEach(t => {
    if (t.withdrawal <= 0) return;
    const parsed = parseTransactionDate(t.date);
    if (!parsed) return;
    const yy = String(parsed.year).slice(2);
    const mm = String(parsed.month).padStart(2, '0');
    const key = year === 'all' ? `${yy}.${mm}` : `${mm}월`;
    const idx = timeline.labels.indexOf(key);
    if (idx >= 0) {
      // 모임비 관련 키워드가 있는 경우만
      const content = t.content;
      if (content.includes('정규모임') || content.includes('모임') || content.includes('회비') || content.includes('식비')) {
        meetingData[idx] += t.withdrawal;
      }
    }
  });

  return {
    labels: timeline.labels,
    meetingExpenses: meetingData,
    totalExpenses: timeline.data.map(d => d.withdrawal)
  };
};

// Helper to determine category
const getCategory = (t: Transaction) => {
  const content = t.content;
  const memo = t.memo || "";

  if (content.includes('!정규모임') || content.includes('모임') || content.includes('회비') || content.includes('식비')) return '정규모임';

  // 경조사/부의/축의 등 경조사성 지출인 경우 '경조사'로 묶음
  if (content.includes('경조사') || content.includes('부의') || content.includes('축의') || content.includes('화환') || content.includes('조의')) {
    return '경조사';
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

// Get meeting-wise expense breakdown (Horizontal Bar Chart)
export const getMeetingWiseExpenses = (transactions: Transaction[], year: string) => {
  const filtered = transactions.filter(t => {
    if (t.withdrawal <= 0) return false;
    if (year !== 'all' && !t.date.startsWith(year.slice(2))) return false;
    return true;
  });

  const breakdown: Record<string, { amount: number, date: string }> = {};

  filtered.forEach(t => {
    const label = t.memo || t.content.replace('!', '');
    const parsed = parseTransactionDate(t.date);
    const datePrefix = parsed ? `${parsed.year}년 ${parsed.month}월` : '';
    const key = year === 'all' ? `${datePrefix} ${label}` : label;
    if (!breakdown[key]) {
      breakdown[key] = { amount: 0, date: t.date };
    }
    breakdown[key].amount += t.withdrawal;
  });

  // Sort by amount descending and take top 10
  return Object.entries(breakdown)
    .sort((a, b) => b[1].amount - a[1].amount)
    .slice(0, 10)
    .map(([label, info]) => [label, info.amount] as [string, number]);
};

/**
 * AI용 납부 현황 요약 텍스트 생성
 */
export const getPaymentSummaryForAI = (transactions: Transaction[], currentMember: string) => {
  const now = new Date();
  const unpaidList = calculateUnpaidStatus(transactions);
  // Sort by date descending AND by ID descending as a solid fallback
  const sortedByDateDesc = [...transactions].sort((a, b) => {
    const dateA = parseTransactionDate(a.date);
    const dateB = parseTransactionDate(b.date);
    if (!dateA || !dateB) return b.id - a.id;

    return (dateB.year - dateA.year) ||
      (dateB.month - dateA.month) ||
      (dateB.day - dateA.day) ||
      (b.id - a.id);
  });
  const latestTx = sortedByDateDesc.length > 0 ? sortedByDateDesc[0] : null;

  let summary = `### [시스템 상태]\n`;
  summary += `- 현 시간: ${now.toLocaleString('ko-KR')}\n`;
  summary += `- 접속자: ${currentMember}\n`;
  summary += `- 현재 잔고: ₩${latestTx ? latestTx.balance.toLocaleString() : 0}\n`;
  summary += `- 총 거래 건수: ${transactions.length}건\n\n`;

  // 회원별 실제 납부 합계 (AI가 정확한 납부 이력 파악하도록)
  const membersToCheck = MEMBERS_LIST.filter(m => m !== '기타(부인)');
  summary += `### [회원별 납부 합계 (전체 기간)]\n`;
  summary += `| 이름 | 전체 납부 총액 | 월 회비 |\n| :--- | :--- | :--- |\n`;
  membersToCheck.forEach(member => {
    const { year: startYear, month: startMonth } = GET_START_DATE(member);
    const fee = MONTHLY_FEE_RULES(member);

    let basePaidMonths = 0;
    const migrationYear = 2026;
    const migrationMonth = 1;
    if (migrationYear > startYear || (migrationYear === startYear && migrationMonth >= startMonth)) {
      basePaidMonths = (migrationYear - startYear) * 12 + (migrationMonth - startMonth) + 1;
    }
    const basePaidAmount = basePaidMonths * fee;

    const totalDeposit = transactions
      .filter(t => t.content === member && t.deposit > 0)
      .reduce((sum, t) => sum + t.deposit, 0) + basePaidAmount;

    summary += `| ${member} | ₩${totalDeposit.toLocaleString()} | ₩${fee.toLocaleString()} |\n`;
  });

  summary += `\n### [회원 미납 현황]\n`;
  if (unpaidList.length > 0) {
    summary += `| 이름 | 미납금액 | 상세내용 |\n| :--- | :--- | :--- |\n`;
    unpaidList.forEach(u => {
      summary += `| ${u.name} | ₩${u.shortage.toLocaleString()} | ${u.labels} |\n`;
    });
  } else {
    summary += `전원 완납 상태입니다.\n`;
  }

  summary += `\n### [최신 거래 50건 (가장 위가 최신)]\n`;
  summary += `| 날짜 | 항목 | 구분 | 금액 | 잔액 | 메모 |\n| :--- | :--- | :--- | :--- | :--- | :--- |\n`;

  const recent50 = sortedByDateDesc.slice(0, 50);
  recent50.forEach(t => {
    const type = t.deposit > 0 ? '입금' : '출금';
    const amount = t.deposit > 0 ? t.deposit : t.withdrawal;
    summary += `| ${t.date} | ${t.content} | ${type} | ₩${amount.toLocaleString()} | ₩${t.balance.toLocaleString()} | ${t.memo || ''} |\n`;
  });

  return summary;
};