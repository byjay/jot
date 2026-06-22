import { Transaction } from '../types';
import { getTransactionDateTimeValue } from './dataService';

// 장부/통계/미납에 표시되는 정회원 목록 (정회원 7 + 기타(부인)).
// ⚠️ 배팅 전용 여자 6명(강귀선·이금자·김순영·정미숙·박희정·강옥희)은 장부에 절대 노출 금지 →
//    여기에 넣지 말 것. (배팅게임 /bat 만 가능, services/memberAccess.ts BETTING_ONLY_NAMES 참고)
export const MEMBERS_LIST = [
  '김봉철',
  '김봉정',
  '배정길',
  '이해경',
  '황상호',
  '곽상태',
  '이한욱',
  '기타(부인)',
];

export const NICKNAME_MAP: Record<string, string> = {
  김봉철: '처리',
  김봉정: '마스터',
  배정길: '배사장',
  이해경: '루매루매',
  황상호: '말이네말',
  곽상태: '상태',
  이한욱: '하누기',
};

const DEFAULT_MONTHLY_FEE = 30000;
const MEMBER_MONTHLY_FEE: Record<string, number> = {
  곽상태: 20000,
};

const MEMBER_START_DATES: Record<string, { year: number; month: number }> = {
  곽상태: { year: 2023, month: 3 },
};

const BASIC_AI_LEDGER_RULES = [
  '- 월 회비는 기본 30,000원이고 곽상태는 20,000원이다.',
  '- 회비를 추가로 낸 달은 다음 달 미납분을 먼저 메우는 방식으로 본다.',
  '- 10,000원 같은 소액 입금은 근거가 부족하면 회비 성격으로 확정하지 말고 확인이 필요하다고 안내한다.',
  '- 정규모임, 숙소비, 식비 같은 지출은 추정으로 확정하지 말고 관리자 확인을 우선 안내한다.',
];

export interface MonthlyStatus {
  year: number;
  month: number;
  label: string;
  amount: number;
  status: 'missed' | 'partial' | 'paid' | 'over';
  txs: Transaction[];
}

const normalizeDateToken = (value: string) =>
  value
    .trim()
    .replace(/년|월/g, '.')
    .replace(/일/g, '')
    .replace(/\//g, '.')
    .replace(/-/g, '.')
    .replace(/\s+/g, '');

export const normalizeMemberName = (name?: string | null) =>
  String(name ?? '').trim().replace(/\s+/g, '');

export const resolveRegisteredMemberName = (name?: string | null) => {
  const normalized = normalizeMemberName(name);
  if (!normalized) {
    return null;
  }

  return MEMBERS_LIST.find((member) => normalizeMemberName(member) === normalized) ?? null;
};

export const isRegisteredMemberName = (name?: string | null) =>
  resolveRegisteredMemberName(name) !== null;

const getMonthlyFee = (name: string) => MEMBER_MONTHLY_FEE[name] ?? DEFAULT_MONTHLY_FEE;

const getStartDate = (name: string) => MEMBER_START_DATES[name] ?? { year: 2023, month: 1 };

export const parseTransactionDate = (dateStr: string) => {
  if (!dateStr) {
    return null;
  }

  const normalized = normalizeDateToken(String(dateStr));
  const parts = normalized.split('.').filter(Boolean);
  if (parts.length < 2) {
    return null;
  }

  const rawYear = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2] ?? '1');

  if (!Number.isFinite(rawYear) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }

  const year = rawYear < 100 ? 2000 + rawYear : rawYear;
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  return { year, month, day };
};

const compareTransactionsAsc = (left: Transaction, right: Transaction) => {
  const leftDate = parseTransactionDate(left.date);
  const rightDate = parseTransactionDate(right.date);
  if (!leftDate || !rightDate) {
    return right.id - left.id;
  }

  const timeDiff = getTransactionDateTimeValue(left) - getTransactionDateTimeValue(right);
  if (timeDiff !== 0) {
    return timeDiff;
  }

  const dateDiff =
    (leftDate.year - rightDate.year) ||
    (leftDate.month - rightDate.month) ||
    (leftDate.day - rightDate.day);

  if (dateDiff !== 0) {
    return dateDiff;
  }

  const leftIsImported = left.id < 1000000;
  const rightIsImported = right.id < 1000000;

  if (leftIsImported && rightIsImported) {
    return right.id - left.id;
  }

  if (!leftIsImported && !rightIsImported) {
    return left.id - right.id;
  }

  if (leftIsImported && !rightIsImported) {
    return -1;
  }

  if (!leftIsImported && rightIsImported) {
    return 1;
  }

  return left.id - right.id;
};

const compareTransactionsDesc = (left: Transaction, right: Transaction) =>
  compareTransactionsAsc(right, left);

const buildMemberMonthMap = (transactions: Transaction[], memberName: string) => {
  const monthMap = new Map<string, Transaction[]>();

  transactions.forEach((transaction) => {
    if (transaction.content !== memberName || transaction.deposit <= 0) {
      return;
    }

    const parsed = parseTransactionDate(transaction.date);
    if (!parsed) {
      return;
    }

    const key = `${parsed.year}-${String(parsed.month).padStart(2, '0')}`;
    const current = monthMap.get(key) ?? [];
    current.push(transaction);
    monthMap.set(key, current);
  });

  return monthMap;
};

const getMemberStatusSnapshot = (transactions: Transaction[], memberName: string) => {
  const monthMap = buildMemberMonthMap(transactions, memberName);
  const fee = getMonthlyFee(memberName);
  const { year: startYear, month: startMonth } = getStartDate(memberName);
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  let year = startYear;
  let month = startMonth;
  let carryForward = 0;
  let shortage = 0;
  let overdueUnits = 0;
  const history: MonthlyStatus[] = [];

  while (year < currentYear || (year === currentYear && month <= currentMonth)) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const monthTxs = (monthMap.get(key) ?? []).sort(compareTransactionsAsc);
    const monthDeposit = monthTxs.reduce((sum, transaction) => sum + transaction.deposit, 0);
    const available = carryForward + monthDeposit;
    const monthShortage = Math.max(fee - available, 0);

    let status: MonthlyStatus['status'] = 'missed';
    if (monthDeposit > fee) {
      status = 'over';
    } else if (monthDeposit === fee || available >= fee) {
      status = 'paid';
    } else if (monthDeposit > 0 || available > 0) {
      status = 'partial';
    }

    shortage += monthShortage;
    overdueUnits += monthShortage / fee;
    carryForward = Math.max(available - fee, 0);

    history.push({
      year,
      month,
      label: `${String(month).padStart(2, '0')}월`,
      amount: monthDeposit,
      status,
      txs: monthTxs,
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  // 총액 기준 정산 (가장 정확한 방식)
  // 월별 carry/shortage 대신, 전체 납부총액 vs 전체 필요액으로 최종 미납 산출
  const totalPaid = Array.from(monthMap.values()).flat().reduce((s, t) => s + t.deposit, 0);
  const totalMonths = history.length;
  const totalRequired = totalMonths * fee;
  shortage = Math.max(totalRequired - totalPaid, 0);
  overdueUnits = fee > 0 ? shortage / fee : 0;

  return {
    fee,
    shortage,
    overdueUnits,
    history,
  };
};

export const calculateBalances = (transactions: Transaction[]): Transaction[] => {
  const sortedAsc = [...transactions].sort(compareTransactionsAsc);
  let runningBalance = 0;

  const withBalances = sortedAsc.map((transaction, index) => {
    if (index === 0) {
      runningBalance = transaction.balance || transaction.deposit - transaction.withdrawal;
    } else if (
      transaction.balance > 0 &&
      transaction.balance !== runningBalance + transaction.deposit - transaction.withdrawal
    ) {
      runningBalance = transaction.balance;
    } else {
      runningBalance = runningBalance + transaction.deposit - transaction.withdrawal;
    }

    return {
      ...transaction,
      balance: runningBalance,
    };
  });

  return withBalances.sort(compareTransactionsDesc);
};

export const calculateUnpaidStatus = (transactions: Transaction[]) => {
  return MEMBERS_LIST
    .filter((member) => member !== '기타(부인)')
    .map((member) => {
      const { shortage, overdueUnits } = getMemberStatusSnapshot(transactions, member);
      if (shortage <= 0) {
        return null;
      }

      const overdueMonths = Math.max(1, Math.ceil(overdueUnits));
      return {
        name: member,
        shortage,
        labels: overdueMonths <= 1 ? '당월분' : `${overdueMonths}개월분 미납`,
      };
    })
    .filter((item): item is { name: string; shortage: number; labels: string } => Boolean(item));
};

export const getMemberMonthlyHistory = (transactions: Transaction[], memberName: string): MonthlyStatus[] =>
  getMemberStatusSnapshot(transactions, memberName).history.reverse();

export const getPaymentSummaryForAI = (transactions: Transaction[], currentMember: string) => {
  const now = new Date();
  const unpaidList = calculateUnpaidStatus(transactions);
  const latestTx = [...transactions].sort(compareTransactionsDesc)[0] ?? null;
  const membersToCheck = MEMBERS_LIST.filter((member) => member !== '기타(부인)');

  let summary = '### [장부 요약]\n';
  summary += `- 현재 시각: ${now.toLocaleString('ko-KR')}\n`;
  summary += `- 접속자: ${currentMember}\n`;
  summary += `- 현재 잔고: ₩${latestTx ? latestTx.balance.toLocaleString() : '0'}\n`;
  summary += `- 총 거래 건수: ${transactions.length}건\n`;

  summary += '\n### [회원별 전체 납부 총액]\n';
  summary += '| 이름 | 전체 납부 총액 | 월 회비 |\n| :--- | :--- | :--- |\n';
  membersToCheck.forEach((member) => {
    const totalDeposit = transactions
      .filter((transaction) => transaction.content === member && transaction.deposit > 0)
      .reduce((sum, transaction) => sum + transaction.deposit, 0);

    summary += `| ${member} | ₩${totalDeposit.toLocaleString()} | ₩${getMonthlyFee(member).toLocaleString()} |\n`;
  });

  summary += '\n### [회원 미납 현황]\n';
  if (unpaidList.length === 0) {
    summary += '전원 완납 상태입니다.\n';
  } else {
    summary += '| 이름 | 미납금액 | 상세 |\n| :--- | :--- | :--- |\n';
    unpaidList.forEach((unpaid) => {
      summary += `| ${unpaid.name} | ₩${unpaid.shortage.toLocaleString()} | ${unpaid.labels} |\n`;
    });
  }

  summary += '\n### [최신 거래 50건]\n';
  summary += '| 날짜 | 항목 | 구분 | 금액 | 잔액 | 메모 |\n| :--- | :--- | :--- | :--- | :--- | :--- |\n';
  [...transactions]
    .sort(compareTransactionsDesc)
    .slice(0, 50)
    .forEach((transaction) => {
      const type = transaction.deposit > 0 ? '입금' : '출금';
      const amount = transaction.deposit > 0 ? transaction.deposit : transaction.withdrawal;
      summary += `| ${transaction.date} | ${transaction.content} | ${type} | ₩${amount.toLocaleString()} | ₩${transaction.balance.toLocaleString()} | ${transaction.memo || ''} |\n`;
    });

  summary += '\n### [AI 해석 규칙]\n';
  BASIC_AI_LEDGER_RULES.forEach((rule) => {
    summary += `${rule}\n`;
  });

  return summary;
};
