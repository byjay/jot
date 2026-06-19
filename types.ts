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

export interface BattingResult {
  matchId: number;
  winnerId: number;
  winner: string;
  finishedAt: string;
}
