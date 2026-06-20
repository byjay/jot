import { QuarterPrediction, BattingResult, RankEntry } from '../../types';

interface Env {
  DB: D1Database;
}

interface BattingDB {
  predictions: QuarterPrediction[];
  result: BattingResult | null;
}

const QUARTER_COUNT = 5;

const arrN = (a: any[]) => Array.from({ length: QUARTER_COUNT }, (_, i) => Math.max(0, parseInt(a?.[i]) || 0));
const sum = (a: number[]) => (a || []).reduce((x, y) => x + (parseInt(String(y)) || 0), 0);

// ── D1 테이블 생성 ──
const ensureBattingTable = async (db?: D1Database) => {
  if (!db) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS batting_predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      k_scores TEXT NOT NULL,
      m_scores TEXT NOT NULL,
      first_goal TEXT,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS batting_result (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      k_scores TEXT NOT NULL,
      m_scores TEXT NOT NULL,
      first_goal TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(id)
    )
  `).run();
};

// ── DB 로드 ──
const loadBattingDB = async (db?: D1Database): Promise<BattingDB> => {
  if (!db) return { predictions: [], result: null };

  try {
    const preds = await db.prepare('SELECT * FROM batting_predictions ORDER BY created_at DESC').all();
    const predictions: QuarterPrediction[] = (preds.results || []).map((row: any) => ({
      name: row.name,
      k: JSON.parse(row.k_scores || '[]'),
      m: JSON.parse(row.m_scores || '[]'),
      first: row.first_goal || null,
      ts: new Date(row.created_at).getTime(),
      pw: row.password,
    }));

    const resultRow = await db.prepare('SELECT * FROM batting_result WHERE id = 1').first();
    const result = resultRow ? {
      k: JSON.parse(resultRow.k_scores || '[]'),
      m: JSON.parse(resultRow.m_scores || '[]'),
      first: resultRow.first_goal || null,
    } : null;

    return { predictions, result };
  } catch {
    return { predictions: [], result: null };
  }
};

// ── GET: 예측 목록 조회 ──
export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { env } = context;
  await ensureBattingTable(env.DB);

  try {
    const db = await loadBattingDB(env.DB);
    // 클라이언트에는 비밀번호 제외
    const safe = db.predictions.map(({ pw, ...rest }) => rest);
    return new Response(JSON.stringify({ predictions: safe, result: db.result }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    console.error('Failed to fetch predictions:', e);
    return new Response(JSON.stringify({ error: 'Failed to fetch' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// ── POST: 예측 제출/수정 ──
export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  await ensureBattingTable(env.DB);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 });
  }

  const { name, k, m, first, pw } = body;

  if (!name || !pw) {
    return new Response(JSON.stringify({ error: 'name, pw required' }), { status: 400 });
  }

  // 비밀번호 4자리 체크
  if (!/^[0-9]{4}$/.test(pw)) {
    return new Response(JSON.stringify({ error: '비밀번호는 4자리 숫자' }), { status: 400 });
  }

  const K = arrN(k);
  const M = arrN(m);
  const ff = (sum(K) >= 1 && sum(M) >= 1 && (first === 'KOR' || first === 'MEX')) ? first : null;

  try {
    const db = env.DB;
    const existing = await db.prepare('SELECT * FROM batting_predictions WHERE name = ?').bind(name).first();

    if (existing) {
      // 비밀번호 검증
      if (existing.password !== pw) {
        return new Response(JSON.stringify({ error: '비밀번호 불일치' }), { status: 403 });
      }
      // 수정
      await db.prepare(`
        UPDATE batting_predictions
        SET k_scores = ?, m_scores = ?, first_goal = ?, updated_at = CURRENT_TIMESTAMP
        WHERE name = ?
      `).bind(JSON.stringify(K), JSON.stringify(M), ff, name).run();
    } else {
      // 신규 등록
      await db.prepare(`
        INSERT INTO batting_predictions (name, k_scores, m_scores, first_goal, password)
        VALUES (?, ?, ?, ?, ?)
      `).bind(name, JSON.stringify(K), JSON.stringify(M), ff, pw).run();
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e: any) {
    console.error('Failed to submit:', e);
    return new Response(JSON.stringify({ error: e.message || 'Failed to submit' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

