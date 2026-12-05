export type Role = 'admin' | 'member';

export interface SessionInfo {
  authenticated: boolean;
  memberName: string;
  displayName?: string;
  role: Role;
  kakaoId?: number;
  expiresAt?: number;
}

export interface Member {
  name: string;
  joinedAt?: string | null;
  active?: number;
  role?: string | null;
}

export interface Transaction {
  id: number | string;
  date: string;
  transactionTime?: string;
  rawContent?: string;
  content: string;
  withdrawal: number;
  deposit: number;
  balance: number;
  memo?: string;
}

export interface Notice {
  id: number;
  user: string;
  content: string;
  date: string;
  timestamp: number;
  type: 'general' | 'meeting';
  meetingDate?: string | null;
  meetingTime?: string | null;
  meetingLocation?: string | null;
  expiresAt?: number | null;
  expiredAt?: number | null;
  settlementData?: unknown;
  receiptUrls?: string | null;
  targetAmount?: number | null;
  memberCount?: number | null;
  perMemberAmount?: number | null;
}

export type SplitStatus = 'paid' | 'unpaid' | 'absent';

export interface SplitMember {
  member: string;
  status: SplitStatus;
  amount: number;
  targetAmount: number;
  note?: string;
}

export interface MeetingSplit {
  meetingKey: string;
  meetingTitle: string;
  baseAmount: number;
  meetingDate: string;
  updatedAt: number;
  members: Record<string, SplitMember>;
  expenses?: { label: string; amount: number }[];
}

export type MeetingSplitMap = Record<string, MeetingSplit>;

export interface Receipt {
  id: number;
  name: string;
  user: string;
  date: string;
  dataUrl: string;
  amount: number;
  items: string;
  purchaseDate: string;
  category: string;
  analyzed: number;
  merchant: string;
  createdAt: number;
}

export interface Claim {
  id: number;
  user: string;
  content: string;
  amount: number;
  receiptUrl?: string | null;
  status: 'PENDING' | 'COMPLETED';
  createdAt: number;
  expiredAt?: number | null;
}

export interface EventItem {
  id: number;
  user: string;
  date: string;
  title: string;
  timestamp: number;
}

export interface VoteOption {
  id: number;
  label: string;
  votes?: number;
}

export interface Vote {
  id: number;
  title: string;
  createdBy: string;
  createdAt: number;
  active: number;
  isMeetingVote?: number;
  meetingLocation?: string | null;
  options: VoteOption[];
  myVoteOptionId?: number | null;
  totalVotes?: number;
}

export interface ActivityLog {
  id: number;
  user: string;
  action: string;
  metadata?: string | null;
  timestamp: number;
}

export interface ChatLog {
  id: number;
  user: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string | null;
  timestamp: number;
}

export interface BootstrapData {
  session: SessionInfo;
  members: Member[];
  ledger: Transaction[];
  notices: Notice[];
  meetingSplits: MeetingSplitMap;
  receipts: Receipt[];
  claims: Claim[];
  events: EventItem[];
  votes: Vote[];
  settings?: { bankName?: string; accountNumber?: string; accountHolder?: string };
}

export type TabId = 'home' | 'ledger' | 'community' | 'stats' | 'settlement' | 'calendar' | 'menu' | 'admin';
