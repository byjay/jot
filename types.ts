export interface Transaction {
  id: number;
  date: string;       // YY.MM.DD
  rawContent: string; // Original content from Excel
  content: string;    // Mapped content
  withdrawal: number; // 찾으신금액
  deposit: number;    // 맡기신금액
  balance: number;    // 거래후 잔액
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
  deadline?: number;
  active: boolean;
  isMeetingVote: boolean; // 모임 일정 투표 여부
  meetingLocation?: string;
}

export interface VoteOption {
  id: string;
  label: string;
  voters: string[]; // member names
}

export interface VoteResult {
  optionId: string;
  label: string;
  count: number;
  percentage: number;
  voters: string[];
}

export interface Event {
  id: number;
  date: string; // YYYY.MM.DD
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

export interface Receipt {
  id: number;
  name: string;
  user: string;
  date: string;
  dataUrl: string;
  // AI Extracted fields
  amount?: number;
  items?: string;
  purchaseDate?: string;
  category?: string;
  analyzed?: boolean;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}