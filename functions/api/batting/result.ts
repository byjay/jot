import { QuarterPrediction, BattingResult } from '../../../types';

interface Env {
  DB: D1Database;
}

const QUARTER_COUNT = 5;
const arrN = (a: any[]) => Array.from({ length: QUARTER_COUNT }, (_, i) => Math.max(0, parseInt(a?.[i]) || 0));

const ensureBattingTable = async (db?: D1Database) => {
  if (!db) return;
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

// ── POST /api/batting/result: 경기 결과 입력 (관리자) ──
export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 });
  }

  const { k, m, first } = body;

  try {
    const K = arrN(k);
    const M = arrN(m);
    const ff = (first === 'KOR' || first === 'MEX') ? first : 'NONE';

    await ensureBattingTable(env.DB);

    // 기존 결과 삭제 후 신규 삽입
    await env.DB.prepare('DELETE FROM batting_result WHERE id = 1').run();
    await env.DB.prepare(`
      INSERT INTO batting_result (id, k_scores, m_scores, first_goal)
      VALUES (1, ?, ?, ?)
    `).bind(JSON.stringify(K), JSON.stringify(M), ff).run();

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e: any) {
    console.error('Failed to save result:', e);
    return new Response(JSON.stringify({ error: e.message || 'Failed to save' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
