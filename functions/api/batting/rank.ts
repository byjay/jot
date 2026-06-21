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

    // 각 예측자의 점수 계산
    const rank: RankEntry[] = db.predictions.map(p => {
      const pk = p.k;
      const pm = p.m;

      // 1단계: 쿼터별 정확히 맞춘 개수 (기본점수)
      let hitCount = 0;
      for (let i = 0; i < QUARTER_COUNT; i++) {
        if ((pk[i] || 0) === (rk[i] || 0) && (pm[i] || 0) === (rm[i] || 0)) {
          hitCount++;
        }
      }

      let totalScore = hitCount;

      // 2단계: 선제골 가산점 (+1점)
      let firstHit: 'hit' | 'miss' | 'na' = 'na';
      if (rf && rf !== 'NONE' && (p.first === 'KOR' || p.first === 'MEX')) {
        if (p.first === rf) {
          firstHit = 'hit';
          totalScore += 1;  // 선제골 맞춤: +1점
        } else {
          firstHit = 'miss';
        }
      }

      // 3단계: 전반전(0,1쿼터) 점수 정확히 일치 가산점 (+1점)
      const h1k = (pk[0] || 0) + (pk[1] || 0);
      const h1m = (pm[0] || 0) + (pm[1] || 0);
      if (h1k === rH1k && h1m === rH1m) {
        totalScore += 1;
      }

      // 4단계: 후반전(2,3쿼터) 점수 정확히 일치 가산점 (+1점)
      const h2k = (pk[2] || 0) + (pk[3] || 0);
      const h2m = (pm[2] || 0) + (pm[3] || 0);
      if (h2k === rH2k && h2m === rH2m) {
        totalScore += 1;
      }

      // 5단계: 전체점수 정확히 일치 가산점 (+1점)
      if (sum(pk) === rTk && sum(pm) === rTm) {
        totalScore += 1;
      }

      // 동점시 기본 오차 (구간별 차이 합)
      let base = 0;
      for (let i = 0; i < QUARTER_COUNT; i++) {
        base += Math.abs((pk[i] || 0) - (rk[i] || 0)) + Math.abs((pm[i] || 0) - (rm[i] || 0));
      }

      return {
        name: p.name,
        k: pk,
        m: pm,
        first: p.first || null,
        ts: p.ts,
        pw: '', // 안전상 제외
        firstHit,
        base,
        diff: -totalScore,  // 점수 기반 정렬용 (높을수록 이기므로 음수로 반전)
        halfHit: hitCount,  // 기본 맞춘 개수
        totalHit: totalScore,     // 최종 총점 (가산점 포함)
      };
    }).sort((a, b) => a.diff - b.diff || a.base - b.base);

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
