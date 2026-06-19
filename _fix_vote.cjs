const fs = require('fs');

// ============================================
// 1. Update types.ts
// ============================================
let types = fs.readFileSync('E:/code-project/jot/types.ts', 'utf8');
const oldVoteType = `export interface Vote {
  id: number;
  title: string;
  options: VoteOption[];
  createdBy: string;
  createdAt: number;
  deadline?: number;
  isMeetingVote: boolean;
  meetingLocation?: string;
}`;
const newVoteType = `export interface Vote {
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
}`;

// Normalize for matching
const nt = types.replace(/\r\n/g, '\n');
const no = oldVoteType.replace(/\r\n/g, '\n');
if (nt.includes(no)) {
  types = nt.replace(no, newVoteType);
  fs.writeFileSync('E:/code-project/jot/types.ts', types, 'utf8');
  console.log('1. types.ts updated');
} else {
  console.log('1. WARN: Vote type not found exactly');
}
