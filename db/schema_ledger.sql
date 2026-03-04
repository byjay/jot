-- transactions 테이블 생성
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY, -- Excel ID or timestamp
    date TEXT NOT NULL,      -- YY.MM.DD or YYYY-MM-DD
    rawContent TEXT,
    content TEXT NOT NULL,
    withdrawal INTEGER DEFAULT 0,
    deposit INTEGER DEFAULT 0,
    balance INTEGER DEFAULT 0,
    memo TEXT
);

-- 초기 기초 데이터는 App에서 마이그레이션 할 예정이므로 생략
