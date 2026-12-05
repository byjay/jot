-- 사이좋계 FINTECH V6 스테이징 스키마 (D1 / SQLite)
CREATE TABLE IF NOT EXISTS members (
  name TEXT PRIMARY KEY,
  joined_at TEXT,
  active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  transactionTime TEXT,
  rawContent TEXT,
  content TEXT NOT NULL,
  withdrawal INTEGER DEFAULT 0,
  deposit INTEGER DEFAULT 0,
  balance INTEGER DEFAULT 0,
  memo TEXT,
  createdAt INTEGER
);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);

CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  content TEXT NOT NULL,
  date TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  type TEXT DEFAULT 'general',
  meetingDate TEXT,
  meetingTime TEXT,
  meetingLocation TEXT,
  expiresAt INTEGER,
  expiredAt INTEGER,
  settlementData TEXT,
  receiptUrls TEXT,
  targetAmount INTEGER,
  memberCount INTEGER,
  perMemberAmount INTEGER
);

CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  dataUrl TEXT NOT NULL,
  amount INTEGER DEFAULT 0,
  items TEXT DEFAULT '',
  purchaseDate TEXT DEFAULT '',
  category TEXT DEFAULT '기타',
  analyzed INTEGER DEFAULT 0,
  merchant TEXT DEFAULT '',
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  content TEXT NOT NULL,
  amount INTEGER NOT NULL,
  receiptUrl TEXT,
  status TEXT DEFAULT 'PENDING',
  createdAt INTEGER NOT NULL,
  expiredAt INTEGER
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  timestamp INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  createdBy TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  active INTEGER DEFAULT 1,
  isMeetingVote INTEGER DEFAULT 0,
  meetingLocation TEXT
);

CREATE TABLE IF NOT EXISTS vote_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voteId INTEGER NOT NULL,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vote_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voteId INTEGER NOT NULL,
  optionId INTEGER NOT NULL,
  voter TEXT NOT NULL,
  timestamp INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  provider TEXT,
  timestamp INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  action TEXT NOT NULL,
  metadata TEXT,
  timestamp INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_timestamp ON activity_logs(timestamp);

CREATE TABLE IF NOT EXISTS meeting_splits (
  meeting_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  received_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_events (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_key ON rate_events(key, at);
