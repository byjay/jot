const fs = require('fs');
let t = fs.readFileSync('E:/code-project/jot/types.ts', 'utf8');

// Replace the Vote interface - match line by line
t = t.replace(
  /export interface Vote \{[^}]*\}/s,
  `export interface Vote {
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
}`
);

fs.writeFileSync('E:/code-project/jot/types.ts', t, 'utf8');
console.log('types.ts updated');
