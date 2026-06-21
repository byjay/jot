export interface Transaction {
  id: number;
  date: string; // YY.MM.DD
  transactionTime?: string; // HH:mm or HH:mm:ss when bank export includes time
  rawContent: string;
  content: string;
  withdrawal: number;
  deposit: number;
  balance: number;
  memo?: string;
}

export interface MemberStats {
  name: string;
  total: number;
  count: number;
  latestTx: Transaction | null;
  history: Transaction[];
}

export interface Notice {
  id: number;
  user: string;
  content: string;
  date: string;
  timestamp: number;
  type?: 'general' | 'meeting';
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
}

export interface Vote {
  id: number;
  title: string;
  options: VoteOption[];
  createdBy: string;
  createdAt: number;
  expiresAt?: number;
  active: boolean;
  isMeetingVote: boolean;
  meetingLocation?: string;
  anonymous?: boolean;
  comments?: VoteComment[];
}

export interface VoteComment {
  id: number;
  voteId: number;
  user: string;
  content: string;
  createdAt: number;
}

export interface VoteOption {
  id: string;
  label: string;
  voters: string[];
}

export interface VoteResult {
  optionId: string;
  label: string;
  count: number;
  percentage: number;
  voters: string[];
}

export interface CalendarEvent {
  id: number;
  date: string; // YY.MM.DD
  title: string;
  user: string;
}

export interface Meeting {
  id: number;
  user: string;
  date: string;
  place: string;
  description: string;
  created: string;
}

export interface ReceiptAnalysis {
  amount: number;
  items: string;
  purchaseDate: string;
  category: string;
  merchant?: string;
  ocrText?: string;
}

export interface ReceiptMemory {
  id: number;
  amount: number;
  items: string;
  purchaseDate: string;
  category: string;
  note?: string;
  rememberedAt: string;
}

export interface Receipt {
  id: number;
  name: string;
  user: string;
  date: string;
  dataUrl: string;
  amount?: number;
  items?: string;
  purchaseDate?: string;
  category?: string;
  analyzed?: boolean;
  merchant?: string;
}

export interface ClaimDraft {
  content: string;
  amount: number;
  receiptUrl?: string;
  sourceLabel?: string;
  receiptAnalysis?: ReceiptAnalysis | null;
  syncToLedger?: boolean;
  ledgerDate?: string;
  ledgerMemo?: string;
}

export interface ChatAttachment {
  kind: 'receipt' | 'image' | 'file';
  name: string;
  mimeType?: string;
  dataUrl?: string;
  textContent?: string;
  summary?: string;
  size?: number;
  analysis?: ReceiptAnalysis;
  remember: boolean;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  displayContent?: string;
  imageUrl?: string;
  imageName?: string;
  attachmentType?: 'receipt';
  receiptAnalysis?: ReceiptAnalysis | null;
  receiptRemembered?: boolean;
  attachment?: ChatAttachment;
}

export interface BattingMatch {
  id: number;
  title: string;
  team1: string;
  team2: string;
  team1Flag?: string;
  team2Flag?: string;
  startTime: string;
  location?: string;
  description?: string;
  status: 'upcoming' | 'ongoing' | 'closed' | 'finished';
  score?: { team1: number; team2: number };
  resultNotes?: string;
  image?: string;
  hasOvertime?: boolean;  // 연장전 포함 여부 (기본값: false)
}

// 4쿼터(하이드레이션 브레이크) + 연장 = 5구간 예측
export interface QuarterPrediction {
  name: string;           // 이름
  k: number[];            // 한국 쿼터별 예상 골 수 (5개)
  m: number[];            // 상대팀 쿼터별 예상 골 수 (5개)
  first?: 'KOR' | 'MEX' | null;  // 선제골 예측 (누가 먼저 득점)
  ts: number;             // 등록 타임스탬프
  pw: string;             // 수정용 비밀번호 (4자리)
}

export interface BattingResult {
  k: number[];            // 한국 쿼터별 실제 골 수 (5개)
  m: number[];            // 상대팀 쿼터별 실제 골 수 (5개)
  first?: 'KOR' | 'MEX' | 'NONE' | null;  // 선제골 (실제)
}

// 순위 산정 결과
export interface RankEntry extends QuarterPrediction {
  firstHit?: 'hit' | 'miss' | 'na';  // 선제골 적중 여부
  base: number;           // 기본 오차 (구간별 |차이| 합산)
  diff: number;           // 최종 오차 (base + 선제골 보정)
  halfHit: number;        // 전반·후반 합계 정확도 (동점 우선순위용)
  totalHit: number;       // 전체 점수 정확도 (동점 우선순위용)
}

export interface BattingBet {
  id: number;
  userId: string;
  userName: string;
  matchId: number;
  selectedTeam: string;
  amount?: number;
  createdAt: string;
  result?: 'pending' | 'won' | 'lost';
  prize?: string;
}
