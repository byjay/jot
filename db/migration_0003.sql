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
