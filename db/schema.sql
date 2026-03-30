-- notices ?뚯씠釉??앹꽦
CREATE TABLE IF NOT EXISTS notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    content TEXT NOT NULL,
    date TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    type TEXT DEFAULT 'general',
    meetingDate TEXT,
    meetingTime TEXT,
    meetingLocation TEXT
);

-- claims ?뚯씠釉??앹꽦 (泥?뎄 諛??곸닔利?愿由?
CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,       -- 泥?뎄 ???(湲곕낯: 源遊됱젙)
    content TEXT NOT NULL,    -- ?댁뿭
    amount INTEGER NOT NULL,  -- 湲덉븸
    receipt_url TEXT,         -- ?곸닔利??대?吏 (Base64 ??
    status TEXT DEFAULT 'PENDING',  -- PENDING (泥?뎄??, COMPLETED (?낃툑?꾨즺)
    created_at INTEGER NOT NULL,
    expired_at INTEGER NOT NULL     -- 3媛쒖썡 ??留뚮즺??(?먮룞 ??젣??
);

-- receipts 테이블 생성 (영수증 원본 및 OCR 결과 저장)
CREATE TABLE IF NOT EXISTS receipts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    user TEXT NOT NULL,
    date TEXT NOT NULL,
    data_url TEXT NOT NULL,
    amount INTEGER DEFAULT 0,
    items TEXT DEFAULT '',
    purchase_date TEXT DEFAULT '',
    category TEXT DEFAULT '기타',
    analyzed INTEGER DEFAULT 0,
    merchant TEXT DEFAULT '',
    created_at INTEGER NOT NULL
);

-- 珥덇린 ?곗씠???덉떆 (?좏깮?ы빆)
-- INSERT INTO notices (user, content, date, timestamp) VALUES ('愿由ъ옄', '?쒖뒪?쒖씠 媛?숇릺?덉뒿?덈떎.', '25.02.11', 1739240000000);

-- events ?뚯씠釉??앹꽦 (?쇱젙)
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    timestamp INTEGER NOT NULL
);

-- votes ?뚯씠釉??앹꽦 (?ы몴)
CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    createdBy TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    active INTEGER DEFAULT 1,
    isMeetingVote INTEGER DEFAULT 0,
    meetingLocation TEXT
);

-- vote_options ?뚯씠釉??앹꽦 (?ы몴 ?듭뀡)
CREATE TABLE IF NOT EXISTS vote_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voteId INTEGER NOT NULL,
    label TEXT NOT NULL,
    FOREIGN KEY (voteId) REFERENCES votes(id)
);

-- vote_records ?뚯씠釉??앹꽦 (?ы몴 湲곕줉)
CREATE TABLE IF NOT EXISTS vote_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voteId INTEGER NOT NULL,
    optionId INTEGER NOT NULL,
    voter TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    FOREIGN KEY (voteId) REFERENCES votes(id),
    FOREIGN KEY (optionId) REFERENCES vote_options(id)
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

CREATE TABLE IF NOT EXISTS kakao_tokens (
    member_name TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    refresh_expires_at INTEGER NOT NULL,
    kakao_id INTEGER DEFAULT 0,
    nickname TEXT DEFAULT '',
    account_name TEXT DEFAULT '',
    name_verified INTEGER DEFAULT 0,
    agreed_at INTEGER DEFAULT 0,
    updated_at INTEGER NOT NULL
);
