import { Transaction } from './types';

export const BUILD_TIME = '2026-06-08 00:23';
export const DATA_SYNC_DATE = '2026-06-07 10:11';

// ⚽ 4쿼터(하이드레이션 브레이크) + 연장 = 5구간 (warehouse 기준)
export const QUARTERS = [
  { id: 0, name: '1쿼터', timeRange: '전반 0-23\'' },
  { id: 1, name: '2쿼터', timeRange: '전반 23-45\'' },
  { id: 2, name: '3쿼터', timeRange: '후반 45-68\'' },
  { id: 3, name: '4쿼터', timeRange: '후반 68-90\'' },
  { id: 4, name: '연장', timeRange: '90-120\'' },
];
export const QUARTER_COUNT = QUARTERS.length;

// 거래내역 content 정규화 (rawContent → content)
export const CONTENT_NORMALIZE_MAP: Record<string, string> = {
  '김봉정계비': '김봉정',
  '이금자': '배정길',
  '김봉철(성찬)': '김봉철',
  '@이자': '@이자',
  '!정규모임': '!정규모임',
};

// 배팅 경기 및 경품 정의
export const BATTING_MATCHES = [
  {
    id: 2,
    title: '⚽ 2026 FIFA 월드컵 | A조 조별리그 최종전',
    team1: '🇰🇷 대한민국',
    team2: '🇿🇦 남아공',
    startTime: '2026-06-25 10:00',
    location: '몬테레이 스타디움, 멕시코',
    description: 'A조 조별리그 최종전 - 조 1·2위 경쟁을 결정하는 경기',
    status: 'upcoming' as const,
    hasOvertime: false  // 48강(조별리그)은 연장전 없음
  },
  {
    id: 3,
    title: '⚽ 2026 FIFA 월드컵 | 16강 (Round of 16)',
    team1: '🇰🇷 대한민국',
    team2: '🏁 미정 (A조 2위 예상)',
    startTime: '2026-06-29 12:00',
    location: '보고타, 콜롬비아',
    description: '16강 (한국이 A조를 통과할 경우)',
    status: 'pending' as const,
    hasOvertime: true  // 16강부터 연장전 있음
  }
];

export const BATTING_PRIZES = [
  { rank: 1, name: '1등', reward: '5만원 배달의민족 상품권', icon: '🥇' },
];

// 최근 1년 거래 내역 (마스터 확인 데이터)
export const INITIAL_DATA: Transaction[] = [
  // 마스터 제공 정확 거래내역 (2026.01.20 ~ 2026.06.20)
  { id: 312, date: '26.06.20', transactionTime: '09:38', rawContent: '예금결산이자', content: '@이자', withdrawal: 0, deposit: 114, balance: 2123242, memo: '예금결산이자' },
  { id: 311, date: '26.06.19', transactionTime: '19:16', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2123128, memo: '' },
  { id: 310, date: '26.06.14', transactionTime: '12:57', rawContent: '경남7월모임숙박', content: '!모임비용', withdrawal: 315000, deposit: 0, balance: 2103128, memo: '7월모임숙박' },
  { id: 309, date: '26.06.07', transactionTime: '10:11', rawContent: '황상호', content: '황상호', withdrawal: 0, deposit: 30000, balance: 2418128, memo: '' },
  { id: 308, date: '26.06.04', transactionTime: '08:57', rawContent: '이한욱', content: '이한욱', withdrawal: 0, deposit: 30000, balance: 2388128, memo: '' },
  { id: 307, date: '26.05.27', transactionTime: '08:57', rawContent: '김봉정계비', content: '김봉정', withdrawal: 0, deposit: 30000, balance: 2358128, memo: '' },
  { id: 306, date: '26.05.26', transactionTime: '09:58', rawContent: '이해경', content: '이해경', withdrawal: 0, deposit: 30000, balance: 2342128, memo: '' },
  { id: 305, date: '26.05.25', transactionTime: '14:21', rawContent: '이금자', content: '배정길', withdrawal: 0, deposit: 30000, balance: 2312128, memo: '' },
  { id: 304, date: '26.05.22', transactionTime: '14:02', rawContent: '김봉철', content: '김봉철', withdrawal: 0, deposit: 30000, balance: 2282128, memo: '' },
  { id: 303, date: '26.05.20', transactionTime: '12:29', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2252128, memo: '' },
  { id: 302, date: '26.05.16', transactionTime: '08:59', rawContent: '예금결산이자', content: '@이자', withdrawal: 0, deposit: 78, balance: 2232128, memo: '예금결산이자' },
  { id: 301, date: '26.05.07', transactionTime: '21:06', rawContent: '황상호', content: '황상호', withdrawal: 0, deposit: 30000, balance: 2232050, memo: '' },
  { id: 300, date: '26.05.04', transactionTime: '09:07', rawContent: '이한욱', content: '이한욱', withdrawal: 0, deposit: 30000, balance: 2202050, memo: '' },
  { id: 299, date: '26.04.28', transactionTime: '00:26', rawContent: '김봉철', content: '김봉철', withdrawal: 0, deposit: 30000, balance: 2172050, memo: '' },
  { id: 298, date: '26.04.27', transactionTime: '09:41', rawContent: '이해경', content: '이해경', withdrawal: 0, deposit: 30000, balance: 2142050, memo: '' },
  { id: 297, date: '26.04.27', transactionTime: '09:00', rawContent: '김봉정계비', content: '김봉정', withdrawal: 0, deposit: 30000, balance: 2112050, memo: '' },
  { id: 296, date: '26.04.25', transactionTime: '14:22', rawContent: '이금자', content: '배정길', withdrawal: 0, deposit: 30000, balance: 2082050, memo: '' },
  { id: 295, date: '26.04.20', transactionTime: '11:30', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2052050, memo: '' },
  { id: 294, date: '26.04.18', transactionTime: '09:14', rawContent: '예금결산이자', content: '@이자', withdrawal: 0, deposit: 81, balance: 2032050, memo: '예금결산이자' },
  { id: 293, date: '26.04.05', transactionTime: '20:59', rawContent: '황상호', content: '황상호', withdrawal: 0, deposit: 30000, balance: 2036469, memo: '' },
  { id: 292, date: '26.04.03', transactionTime: '08:50', rawContent: '이한욱', content: '이한욱', withdrawal: 0, deposit: 30000, balance: 2006469, memo: '' },
  { id: 291, date: '26.03.30', transactionTime: '09:42', rawContent: '농협3월정규모임', content: '!정규모임', withdrawal: 653100, deposit: 0, balance: 1976469, memo: '3월정규모임' },
  { id: 290, date: '26.03.27', transactionTime: '08:50', rawContent: '김봉정계비', content: '김봉정', withdrawal: 0, deposit: 30000, balance: 2629569, memo: '' },
  { id: 289, date: '26.03.25', transactionTime: '21:16', rawContent: '김봉철(성찬)', content: '김봉철', withdrawal: 0, deposit: 30000, balance: 2599569, memo: '' },
  { id: 288, date: '26.03.25', transactionTime: '14:21', rawContent: '이금자', content: '배정길', withdrawal: 0, deposit: 30000, balance: 2569569, memo: '' },
  { id: 287, date: '26.03.25', transactionTime: '09:11', rawContent: '이해경', content: '이해경', withdrawal: 0, deposit: 30000, balance: 2539569, memo: '' },
  { id: 286, date: '26.03.21', transactionTime: '10:46', rawContent: '예금결산이자', content: '@이자', withdrawal: 0, deposit: 99, balance: 2509569, memo: '예금결산이자' },
  { id: 285, date: '26.03.20', transactionTime: '18:10', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2509470, memo: '' },
  { id: 284, date: '26.03.07', transactionTime: '10:47', rawContent: '황상호', content: '황상호', withdrawal: 0, deposit: 30000, balance: 2489470, memo: '' },
  { id: 283, date: '26.03.03', transactionTime: '09:20', rawContent: '이한욱', content: '이한욱', withdrawal: 0, deposit: 30000, balance: 2459470, memo: '' },
  { id: 282, date: '26.02.27', transactionTime: '08:58', rawContent: '김봉정계비', content: '김봉정', withdrawal: 0, deposit: 30000, balance: 2429470, memo: '' },
  { id: 281, date: '26.02.26', transactionTime: '00:29', rawContent: '김봉철(성찬)', content: '김봉철', withdrawal: 0, deposit: 130000, balance: 2399470, memo: '' },
  { id: 280, date: '26.02.25', transactionTime: '14:22', rawContent: '이금자', content: '배정길', withdrawal: 0, deposit: 30000, balance: 2269470, memo: '' },
  { id: 279, date: '26.02.25', transactionTime: '09:35', rawContent: '이해경', content: '이해경', withdrawal: 0, deposit: 30000, balance: 2239470, memo: '' },
  { id: 278, date: '26.02.21', transactionTime: '09:48', rawContent: '예금결산이자', content: '@이자', withdrawal: 0, deposit: 98, balance: 2209470, memo: '예금결산이자' },
  { id: 277, date: '26.02.13', transactionTime: '11:07', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2209372, memo: '' },
  { id: 276, date: '26.02.06', transactionTime: '21:06', rawContent: '황상호', content: '황상호', withdrawal: 0, deposit: 30000, balance: 2189372, memo: '' },
  { id: 275, date: '26.02.03', transactionTime: '08:50', rawContent: '이한욱', content: '이한욱', withdrawal: 0, deposit: 30000, balance: 2159372, memo: '' },
  { id: 274, date: '26.01.28', transactionTime: '01:34', rawContent: '김봉철(성찬)', content: '김봉철', withdrawal: 0, deposit: 30000, balance: 2129372, memo: '' },
  { id: 273, date: '26.01.27', transactionTime: '08:51', rawContent: '김봉정계비', content: '김봉정', withdrawal: 0, deposit: 30000, balance: 2099372, memo: '' },
  { id: 272, date: '26.01.26', transactionTime: '08:56', rawContent: '이해경', content: '이해경', withdrawal: 0, deposit: 30000, balance: 2069372, memo: '' },
  { id: 271, date: '26.01.25', transactionTime: '14:20', rawContent: '이금자', content: '배정길', withdrawal: 0, deposit: 30000, balance: 2039372, memo: '' },
  { id: 270, date: '26.01.20', transactionTime: '11:07', rawContent: '곽상태', content: '곽상태', withdrawal: 0, deposit: 20000, balance: 2009372, memo: '' },
];
