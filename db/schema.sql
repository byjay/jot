-- notices 테이블 생성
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

-- claims 테이블 생성 (청구 및 영수증 관리)
CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,       -- 청구 대상 (기본: 김봉정)
    content TEXT NOT NULL,    -- 내역
    amount INTEGER NOT NULL,  -- 금액
    receipt_url TEXT,         -- 영수증 이미지 (Base64 등)
    status TEXT DEFAULT 'PENDING',  -- PENDING (청구함), COMPLETED (입금완료)
    created_at INTEGER NOT NULL,
    expired_at INTEGER NOT NULL     -- 3개월 후 만료일 (자동 삭제용)
);

-- 초기 데이터 예시 (선택사항)
-- INSERT INTO notices (user, content, date, timestamp) VALUES ('관리자', '시스템이 가동되었습니다.', '25.02.11', 1739240000000);

-- events 테이블 생성 (일정)
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    timestamp INTEGER NOT NULL
);

-- votes 테이블 생성 (투표)
CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    createdBy TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    active INTEGER DEFAULT 1,
    isMeetingVote INTEGER DEFAULT 0,
    meetingLocation TEXT
);

-- vote_options 테이블 생성 (투표 옵션)
CREATE TABLE IF NOT EXISTS vote_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voteId INTEGER NOT NULL,
    label TEXT NOT NULL,
    FOREIGN KEY (voteId) REFERENCES votes(id)
);

-- vote_records 테이블 생성 (투표 기록)
CREATE TABLE IF NOT EXISTS vote_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voteId INTEGER NOT NULL,
    optionId INTEGER NOT NULL,
    voter TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    FOREIGN KEY (voteId) REFERENCES votes(id),
    FOREIGN KEY (optionId) REFERENCES vote_options(id)
);
