-- activity_logs 테이블 생성
CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    action TEXT NOT NULL,
    metadata TEXT, -- JSON string for additional context
    timestamp INTEGER NOT NULL
);

-- chat_logs 테이블 생성
CREATE TABLE IF NOT EXISTS chat_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    role TEXT NOT NULL, -- 'user' or 'assistant'
    content TEXT NOT NULL,
    provider TEXT, -- 'perplexity' or 'groq'
    timestamp INTEGER NOT NULL
);
