interface Env {
  DB: D1Database;
}

interface BattingBet {
  id: number;
  matchId: number;
  userName: string;
  selectedTeam: string;
  createdAt: string;
  result?: string;
}

const ensureBattingTable = async (db?: D1Database) => {
  if (!db) return;

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS betting_bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matchId INTEGER NOT NULL,
      userName TEXT NOT NULL,
      selectedTeam TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      result TEXT,
      UNIQUE(matchId, userName)
    )
  `).run();
};

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { env } = context;

  await ensureBattingTable(env.DB);

  try {
    const result = await env.DB.prepare(
      'SELECT * FROM betting_bets ORDER BY createdAt DESC'
    ).all();

    return new Response(JSON.stringify(result.results || []), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    console.error('Failed to fetch bets:', e);
    return new Response(JSON.stringify({ error: 'Failed to fetch bets' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  await ensureBattingTable(env.DB);

  let body: { matchId: number; selectedTeam: string; userName: string };
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400 });
  }

  const { matchId, selectedTeam, userName } = body;

  if (!matchId || !selectedTeam || !userName) {
    return new Response(JSON.stringify({ error: 'Missing required fields' }), { status: 400 });
  }

  try {
    // 기존 베팅 확인 후 업데이트 또는 생성
    const existing = await env.DB.prepare(
      'SELECT * FROM betting_bets WHERE matchId = ? AND userName = ?'
    ).bind(matchId, userName).first();

    if (existing) {
      // 기존 베팅 업데이트
      await env.DB.prepare(
        'UPDATE betting_bets SET selectedTeam = ? WHERE matchId = ? AND userName = ?'
      ).bind(selectedTeam, matchId, userName).run();
    } else {
      // 새 베팅 생성
      await env.DB.prepare(
        'INSERT INTO betting_bets (matchId, userName, selectedTeam, createdAt) VALUES (?, ?, ?, ?)'
      ).bind(matchId, userName, selectedTeam, new Date().toISOString()).run();
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e: any) {
    console.error('Failed to place bet:', e);
    return new Response(JSON.stringify({ error: e.message || 'Failed to place bet' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
