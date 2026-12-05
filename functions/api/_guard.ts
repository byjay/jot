// 공통 가드: 세션 검증, 테이블 보장, 감사 로그, 레이트 리밋
import {
  getSession,
  isSameOrigin,
  jsonResponse,
  requireAdminSession,
  requireSession,
  type SessionEnv,
  type SessionPayload,
} from './_session';

export interface AppEnv extends SessionEnv {
  DB: D1Database;
  ADMIN_PASSWORD?: string;
  PUBLIC_ORIGIN?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  WOORI_WEBHOOK_SECRET?: string;
  STAGING_MODE?: string;
  ADMIN_NAME?: string;
}

export const ok = (data: unknown, statusOrHeaders: number | Record<string, string> = 200, headers: Record<string, string> = {}) => {
  const status = typeof statusOrHeaders === 'number' ? statusOrHeaders : 200;
  const extra = typeof statusOrHeaders === 'number' ? headers : statusOrHeaders;
  return jsonResponse(data, { status, headers: extra });
};

export const fail = (message: string, status = 400, extra: Record<string, unknown> = {}) =>
  jsonResponse({ error: message, ...extra }, { status });

export const methodNotAllowed = () => new Response(null, { status: 405, headers: { Allow: 'GET, POST, PATCH, DELETE' } });

export const readJson = async <T>(request: Request, limit = 2_000_000): Promise<T> => {
  const text = await request.text();
  if (text.length > limit) throw new Error('요청 본문이 너무 큽니다.');
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('JSON 형식이 올바르지 않습니다.');
  }
};

export const sessionOrNull = async (request: Request, env: AppEnv) => {
  if (!env.SESSION_SECRET) return null;
  return getSession(request, env);
};

export const guardSession = async (request: Request, env: AppEnv): Promise<SessionPayload | Response> => {
  const session = await requireSession(request, env as SessionEnv);
  return session;
};

export const guardAdmin = async (request: Request, env: AppEnv): Promise<SessionPayload | Response> => {
  if (!isSameOrigin(request)) return fail('허용되지 않은 출처의 요청입니다.', 403);
  return requireAdminSession(request, env as SessionEnv);
};

export const guardMemberWrite = async (request: Request, env: AppEnv): Promise<SessionPayload | Response> => {
  if (!isSameOrigin(request)) return fail('허용되지 않은 출처의 요청입니다.', 403);
  return requireSession(request, env as SessionEnv);
};

export const logActivity = async (env: AppEnv, user: string, action: string, metadata?: unknown) => {
  try {
    await env.DB.prepare(
      'INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)'
    )
      .bind(user, action, metadata === undefined ? null : JSON.stringify(metadata), Date.now())
      .run();
  } catch {
    /* logging must never break the request */
  }
};

export const clientIp = (request: Request) =>
  request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown';

export const rateLimit = async (env: AppEnv, key: string, limit: number, windowMs: number) => {
  const now = Date.now();
  const since = now - windowMs;
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS rate_events (key TEXT NOT NULL, at INTEGER NOT NULL)'
    ).run();
    const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM rate_events WHERE key = ? AND at > ?')
      .bind(key, since)
      .first<{ count: number }>();
    const count = Number(row?.count || 0);
    if (count >= limit) return { allowed: false, remaining: 0 };
    await env.DB.prepare('INSERT INTO rate_events (key, at) VALUES (?, ?)').bind(key, now).run();
    if (Math.random() < 0.05) {
      await env.DB.prepare('DELETE FROM rate_events WHERE at < ?').bind(now - 24 * 60 * 60 * 1000).run();
    }
    return { allowed: true, remaining: limit - count - 1 };
  } catch {
    // 저장소 오류 시 닫지 않는다(가용성), 대신 상위 인증이 계속 검증한다.
    return { allowed: true, remaining: 0 };
  }
};

/** 테이블이 없어도 첫 요청에서 동작하도록 보장한다(마이그레이션 누락 방어). */
export const ensureSchema = async (env: AppEnv) => {
  const statements = [
    `CREATE TABLE IF NOT EXISTS members (name TEXT PRIMARY KEY, joined_at TEXT, active INTEGER DEFAULT 1)`,
    `CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY, date TEXT NOT NULL, transactionTime TEXT, rawContent TEXT,
      content TEXT NOT NULL, withdrawal INTEGER DEFAULT 0, deposit INTEGER DEFAULT 0,
      balance INTEGER DEFAULT 0, memo TEXT, createdAt INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, content TEXT NOT NULL,
      date TEXT NOT NULL, timestamp INTEGER NOT NULL, type TEXT DEFAULT 'general',
      meetingDate TEXT, meetingTime TEXT, meetingLocation TEXT,
      expiresAt INTEGER, expiredAt INTEGER, settlementData TEXT, receiptUrls TEXT,
      targetAmount INTEGER, memberCount INTEGER, perMemberAmount INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, user TEXT NOT NULL, date TEXT NOT NULL,
      dataUrl TEXT NOT NULL, amount INTEGER DEFAULT 0, items TEXT DEFAULT '', purchaseDate TEXT DEFAULT '',
      category TEXT DEFAULT '기타', analyzed INTEGER DEFAULT 0, merchant TEXT DEFAULT '', createdAt INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, content TEXT NOT NULL, amount INTEGER NOT NULL,
      receiptUrl TEXT, status TEXT DEFAULT 'PENDING', createdAt INTEGER NOT NULL, expiredAt INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, date TEXT NOT NULL, title TEXT NOT NULL, timestamp INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, createdBy TEXT NOT NULL, createdAt INTEGER NOT NULL,
      active INTEGER DEFAULT 1, isMeetingVote INTEGER DEFAULT 0, meetingLocation TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS vote_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT, voteId INTEGER NOT NULL, label TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS vote_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, voteId INTEGER NOT NULL, optionId INTEGER NOT NULL,
      voter TEXT NOT NULL, timestamp INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS chat_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL,
      provider TEXT, timestamp INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, action TEXT NOT NULL, metadata TEXT, timestamp INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS meeting_splits (
      meeting_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
    `CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, received_at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS rate_events (key TEXT NOT NULL, at INTEGER NOT NULL)`,
  ];
  for (const sql of statements) {
    try {
      await env.DB.prepare(sql).run();
    } catch {
      /* noop */
    }
  }
};

export const HANDLED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

export const preflight = (request: Request) => {
  if (request.method !== 'OPTIONS') return null;
  const origin = request.headers.get('Origin') || '';
  const allowed = origin && new URL(request.url).host === new URL(origin).host;
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': allowed ? origin : 'null',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin',
    },
  });
};
