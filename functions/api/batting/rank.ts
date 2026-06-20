import { QuarterPrediction, BattingResult, RankEntry } from '../../../types';

interface Env {
  DB: D1Database;
}

interface BattingDB {
  predictions: QuarterPrediction[];
  result: BattingResult | null;
}

const QUARTER_COUNT = 5;
const sum = (a: number[]) => (a || []).reduce((x, y) => x + (parseInt(String(y)) || 0), 0);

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

// ── GET /api/batting/rank: 순위 산정 ──
export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { env } = context;

  try {
    await ensureBattingTable(env.DB);
    const db = await loadBattingDB(env.DB);

    if (!db.result) {
      return new Response(JSON.stringify({ result: null, rank: [] }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const rk = db.result.k;
    const rm = db.result.m;
    const rf = db.result.first;

    // 전반(0,1쿼터)·후반(2,3쿼터) 합계
    const rH1k = (rk[0] || 0) + (rk[1] || 0);
    const rH1m = (rm[0] || 0) + (rm[1] || 0);
    const rH2k = (rk[2] || 0) + (rk[3] || 0);
    const rH2m = (rm[2] || 0) + (rm[3] || 0);

    // 전체 합계
    const rTk = sum(rk);
    const rTm = sum(rm);

    // 각 예측자의 오차 계산
    const rank: RankEntry[] = db.predictions.map(p => {
      const pk = p.k;
      const pm = p.m;

      // 기본 오차 = 구간별 |차이| 합산
      let base = 0;
      for (let i = 0; i < QUARTER_COUNT; i++) {
        base += Math.abs((pk[i] || 0) - (rk[i] || 0)) + Math.abs((pm[i] || 0) - (rm[i] || 0));
      }

      // 선제골 판정
      let firstHit: 'hit' | 'miss' | 'na' = 'na';
      let adj = 0;
      if (rf && rf !== 'NONE' && (p.first === 'KOR' || p.first === 'MEX')) {
        if (p.first === rf) {
          firstHit = 'hit';
          adj = -1;
        } else {
          firstHit = 'miss';
          adj = 1;
        }
      }

      // 동점 우선순위: 전반·후반 합계 정확도
      const h1 = ((pk[0] || 0) + (pk[1] || 0)) === rH1k && ((pm[0] || 0) + (pm[1] || 0)) === rH1m ? 1 : 0;
      const h2 = ((pk[2] || 0) + (pk[3] || 0)) === rH2k && ((pm[2] || 0) + (pm[3] || 0)) === rH2m ? 1 : 0;
      const halfHit = h1 + h2;

      // 동점 우선순위: 전체 점수 정확도
      const totalHit = sum(pk) === rTk && sum(pm) === rTm ? 1 : 0;

      return {
        name: p.name,
        k: pk,
        m: pm,
        first: p.first || null,
        ts: p.ts,
        pw: '', // 안전상 제외
        firstHit,
        base,
        diff: base + adj,
        halfHit,
        totalHit,
      };
    }).sort((a, b) => a.diff - b.diff || b.halfHit - a.halfHit || b.totalHit - a.totalHit);

    return new Response(JSON.stringify({ result: db.result, rank }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    console.error('Failed to compute rank:', e);
    return new Response(JSON.stringify({ error: 'Failed to compute rank' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
