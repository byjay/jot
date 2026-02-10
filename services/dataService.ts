import { Transaction } from '../types';

// 요청하신 매핑 테이블에 따른 엄격한 변환 로직
const mapContent = (raw: string): string => {
  const normalized = raw.trim(); 

  // 1. 특수 규칙 (가장 먼저 체크)
  if (normalized.includes("예금결산") || normalized.includes("이자")) return "@이자";
  if (normalized.includes("모임") || normalized.includes("경비")) return "!정규모임";
  
  // 2. 이름 매핑 규칙
  if (normalized.includes("이금자")) return "배정길";
  if (normalized.includes("배정길")) return "배정길";
  
  if (normalized.includes("황상호")) return "황상호";
  if (normalized.includes("이한욱")) return "이한욱";
  if (normalized.includes("김봉철")) return "김봉철"; 
  if (normalized.includes("김봉정")) return "김봉정"; 
  if (normalized.includes("이해경")) return "이해경";
  if (normalized.includes("곽상태")) return "곽상태";
  if (normalized.includes("기타") || normalized.includes("부인")) return "기타(부인)";

  return normalized;
};

// 날짜 파싱 (YYYY.MM.DD HH:mm -> YY.MM.DD)
const parseDate = (rawDate: string): string => {
  if (!rawDate) return "";
  try {
    const trimmed = rawDate.trim();
    // 2026.02.06 21:06 -> 2026.02.06
    const datePart = trimmed.split(' ')[0]; 
    const parts = datePart.split('.');
    
    if (parts.length === 3) {
      // 2026 -> 26
      const year = parts[0].length === 4 ? parts[0].slice(2) : parts[0];
      const month = parts[1].padStart(2, '0');
      const day = parts[2].padStart(2, '0');
      return `${year}.${month}.${day}`;
    }
    return trimmed;
  } catch (e) {
    return rawDate;
  }
};

// 숫자 파싱
const parseMoney = (raw: string): number => {
  if (!raw) return 0;
  const clean = raw.toString().replace(/,/g, '').trim();
  return parseInt(clean, 10) || 0;
};

export const processExcelData = (pastedData: string): Transaction[] => {
  const lines = pastedData.trim().split('\n');
  const transactions: Transaction[] = [];

  // 엑셀 컬럼 구조 대응:
  // No | 거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액 | 거래후 잔액 | 취급기관
  
  lines.forEach((line) => {
    const cols = line.split('\t');
    
    // 데이터 유효성 검사
    if (cols.length < 5) return;
    
    // 헤더 행 Skip
    if (cols[1] === '거래일시' || cols[0] === 'No.') return;

    // 데이터 추출
    const idRaw = cols[0];
    const dateRaw = cols[1]; 
    const contentRaw = cols[3]; 
    const withdrawalRaw = cols[4]; 
    const depositRaw = cols[5]; 
    const balanceRaw = cols[6]; 

    const rawContent = contentRaw || "";
    const mappedContent = mapContent(rawContent);
    const date = parseDate(dateRaw);
    const withdrawal = parseMoney(withdrawalRaw);
    const deposit = parseMoney(depositRaw);
    const balance = parseMoney(balanceRaw);
    
    const id = parseInt(idRaw, 10) || Date.now() + Math.random();

    transactions.push({
      id,
      date,
      rawContent: rawContent.trim(),
      content: mappedContent,
      withdrawal,
      deposit,
      balance
    });
  });

  // 날짜 기준 내림차순 정렬
  return transactions.sort((a, b) => {
    // 날짜가 같으면 ID(No) 역순 (보통 최신 거래가 No가 높음)
    if (a.date === b.date) {
      return b.id - a.id; 
    }
    return b.date.localeCompare(a.date);
  });
};