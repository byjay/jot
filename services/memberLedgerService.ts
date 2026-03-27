import { Transaction } from '../types';

export const MEMBERS_LIST = [
  '김봉철',
  '김봉정',
  '배정길',
  '이해경',
  '황상호',
  '곽상태',
  '이한욱',
  '기타(부인)'
];

export const NICKNAME_MAP: Record<string, string> = {
  김봉철: '처리',
  김봉정: '마스터',
  배정길: '배사장',
  이해경: '루매루매',
  황상호: '말이네말',
  곽상태: '상태',
  이한욱: '하누기'
};

export const normalizeMemberName = (name?: string | null) =>
  String(name ?? '').trim().replace(/\s+/g, '');

export const resolveRegisteredMemberName = (name?: string | null) => {
  const normalized = normalizeMemberName(name);
  if (!normalized) return null;

  return MEMBERS_LIST.find((member) => normalizeMemberName(member) === normalized) ?? null;
};

export const isRegisteredMemberName = (name?: string | null) =>
  resolveRegisteredMemberName(name) !== null;

const BASIC_AI_LEDGER_RULES = [
  '- 월 회비는 기본 30,000원이며 곽상태는 20,000원이다.',
  '- 10,000원 입금은 우선 월 납부 성격의 정규지입 후보로 해석하되, 다른 근거가 있으면 그 근거를 우선한다.',
  '- 여러 달치 회비를 한 번에 납부한 금액은 선납으로 보고 다음 달들에 이월해서 판단한다.',
  '- 정규지출, 정규모임, 숙소비, 식비처럼 보이는 지출은 추측으로 확정하지 말고 관리자에게 지출 내역 확인을 요청하라고 안내한다.'
];

const MONTHLY_FEE_DEFAULT = 30000;

const getMonthlyFee = (name: string) => (name === '곽상태' ? 20000 : MONTHLY_FEE_DEFAULT);

const getStartDate = (name: string) => {
  if (name === '곽상태') {
    return { year: 2025, month: 1 };
  }

  return { year: 2023, month: 1 };
};

export const parseTransactionDate = (dateStr: string) => {
  try {
    if (!dateStr) return null;

    let year: number;
    let month: number;
    let day: number;

    if (dateStr.includes('.')) {
      const parts = dateStr.split('.');
      if (parts.length < 2) return null;
      const yy = parseInt(parts[0], 10);
      year = yy < 100 ? 2000 + yy : yy;
      month = parseInt(parts[1], 10);
      day = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
    } else if (dateStr.includes('-')) {
      const parts = dateStr.split('-');
      if (parts.length < 2) return null;
      const yval = parseInt(parts[0], 10);
      year = yval < 100 ? 2000 + yval : yval;
      month = parseInt(parts[1], 10);
      day = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
    } else {
      return null;
    }

    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    return { year, month, day };
  } catch {
    return null;
  }
};

export const calculateBalances = (transactions: Transaction[]): Transaction[] => {
  const sortedAsc = [...transactions].sort((a, b) => {
    const dateA = parseTransactionDate(a.date);
    const dateB = parseTransactionDate(b.date);
    if (!dateA || !dateB) return b.id - a.id;

    const dateDiff =
      (dateA.year - dateB.year) ||
      (dateA.month - dateB.month) ||
      (dateA.day - dateB.day);

    if (dateDiff !== 0) return dateDiff;

    const aIsExcel = a.id < 1000000;
    const bIsExcel = b.id < 1000000;

    if (aIsExcel && bIsExcel) return b.id - a.id;
    if (!aIsExcel && !bIsExcel) return a.id - b.id;
    if (aIsExcel && !bIsExcel) return -1;
    if (!aIsExcel && bIsExcel) return 1;

    return a.id - b.id;
  });

  let runningBalance = 0;
  const withBalances = sortedAsc.map((tx, index) => {
    if (index === 0) {
      runningBalance = tx.balance || tx.deposit - tx.withdrawal;
    } else if (tx.balance > 0 && tx.balance !== runningBalance + tx.deposit - tx.withdrawal) {
      runningBalance = tx.balance;
    } else {
      runningBalance = runningBalance + tx.deposit - tx.withdrawal;
    }

    return {
      ...tx,
      balance: runningBalance
    };
  });

  return withBalances.sort((a, b) => {
    const dateA = parseTransactionDate(a.date);
    const dateB = parseTransactionDate(b.date);
    if (!dateA || !dateB) return b.id - a.id;

    const dateDiff =
      (dateB.year - dateA.year) ||
      (dateB.month - dateA.month) ||
      (dateB.day - dateA.day);

    if (dateDiff !== 0) return dateDiff;

    const aIsExcel = a.id < 1000000;
    const bIsExcel = b.id < 1000000;

    if (aIsExcel && bIsExcel) return a.id - b.id;
    if (!aIsExcel && !bIsExcel) return b.id - a.id;
    if (aIsExcel && !bIsExcel) return 1;
    if (!aIsExcel && bIsExcel) return -1;

    return b.id - a.id;
  });
};

export const calculateUnpaidStatus = (transactions: Transaction[]) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const unpaidData: { name: string; shortage: number; labels: string }[] = [];

  MEMBERS_LIST.forEach((member) => {
    if (member === '기타(부인)') return;

    const { year: startYear, month: startMonth } = getStartDate(member);
    const fee = getMonthlyFee(member);

    let expectedMonths = 0;
    if (currentYear > startYear || (currentYear === startYear && currentMonth >= startMonth)) {
      expectedMonths = (currentYear - startYear) * 12 + (currentMonth - startMonth) + 1;
    }

    const expectedAmount = expectedMonths * fee;
    const totalDeposit = transactions
      .filter((transaction) => transaction.content === member && transaction.deposit > 0)
      .reduce((sum, transaction) => sum + transaction.deposit, 0);

    const totalShortage = Math.max(expectedAmount - totalDeposit, 0);
    if (totalShortage <= 0) return;

    const unpaidMonthCount = Math.ceil(totalShortage / fee);
    unpaidData.push({
      name: member,
      shortage: totalShortage,
      labels: unpaidMonthCount <= 1 ? '당월분' : `${unpaidMonthCount}개월분 미납`
    });
  });

  return unpaidData;
};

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
  const fee = getMonthlyFee(memberName);

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  let carryForward = 0;
  let year = 2023;
  let month = 1;

  while (year < currentYear || (year === currentYear && month <= currentMonth)) {
    const monthStr = String(month).padStart(2, '0');
    const monthTxs = transactions.filter((transaction) => {
      if (transaction.content !== memberName || transaction.deposit <= 0) return false;
      const parsed = parseTransactionDate(transaction.date);
      return Boolean(parsed && parsed.year === year && parsed.month === month);
    });

    const monthDeposit = monthTxs.reduce((sum, transaction) => sum + transaction.deposit, 0);
    const available = carryForward + monthDeposit;

    let status: MonthlyStatus['status'] = 'missed';
    if (available === 0) {
      status = 'missed';
    } else if (available < fee) {
      status = 'partial';
    } else if (available === fee) {
      status = 'paid';
    } else {
      status = 'over';
    }

    carryForward = Math.max(available - fee, 0);

    history.push({
      year,
      month,
      label: `${monthStr}월`,
      amount: monthDeposit,
      status,
      txs: monthTxs
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return history.reverse();
};

export const getPaymentSummaryForAI = (transactions: Transaction[], currentMember: string) => {
  const now = new Date();
  const latestTx = transactions[0] ?? null;
  const unpaidList = calculateUnpaidStatus(transactions);
  const membersToCheck = MEMBERS_LIST.filter((member) => member !== '기타(부인)');

  let summary = '### [장부 요약]\n';
  summary += `- 현 시간: ${now.toLocaleString('ko-KR')}\n`;
  summary += `- 접속자: ${currentMember}\n`;
  summary += `- 현재 잔고: ₩${latestTx ? latestTx.balance.toLocaleString() : '0'}\n`;
  summary += `- 총 거래 건수: ${transactions.length}건\n\n`;

  summary += '### [회원별 납부 합계 (전체 기간)]\n';
  summary += '| 이름 | 전체 납부 총액 | 월 회비 |\n| :--- | :--- | :--- |\n';
  for (const member of membersToCheck) {
    const totalDeposit = transactions
      .filter((transaction) => transaction.content === member && transaction.deposit > 0)
      .reduce((sum, transaction) => sum + transaction.deposit, 0);
    const fee = getMonthlyFee(member);
    summary += `| ${member} | ₩${totalDeposit.toLocaleString()} | ₩${fee.toLocaleString()} |\n`;
  }

  summary += '\n### [회원 미납 현황]\n';
  if (unpaidList.length > 0) {
    summary += '| 이름 | 미납금액 | 상세내용 |\n| :--- | :--- | :--- |\n';
    for (const unpaid of unpaidList) {
      summary += `| ${unpaid.name} | ₩${unpaid.shortage.toLocaleString()} | ${unpaid.labels} |\n`;
    }
  } else {
    summary += '전원 완납 상태입니다.\n';
  }

  summary += '\n### [최신 거래 50건 (가장 위가 최신)]\n';
  summary += '| 날짜 | 항목 | 구분 | 금액 | 잔액 | 메모 |\n| :--- | :--- | :--- | :--- | :--- | :--- |\n';
  for (const transaction of transactions.slice(0, 50)) {
    const isDeposit = transaction.deposit > 0;
    const amount = isDeposit ? transaction.deposit : transaction.withdrawal;
    const type = isDeposit ? '입금' : '출금';
    summary += `| ${transaction.date} | ${transaction.content} | ${type} | ₩${amount.toLocaleString()} | ₩${transaction.balance.toLocaleString()} | ${transaction.memo || ''} |\n`;
  }

  summary += '\n### [AI 기본 해석 규칙]\n';
  BASIC_AI_LEDGER_RULES.forEach((rule) => {
    summary += `${rule}\n`;
  });

  return summary;
};
