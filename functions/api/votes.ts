import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const ensureTables = async (db: any) => {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      createdBy TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      expiresAt INTEGER,
      active INTEGER DEFAULT 1,
      isMeetingVote INTEGER DEFAULT 0,
      meetingLocation TEXT,
      anonymous INTEGER DEFAULT 0
    )
  `).run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS vote_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voteId INTEGER NOT NULL,
      label TEXT NOT NULL
    )
  `).run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS vote_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voteId INTEGER NOT NULL,
      optionId INTEGER NOT NULL,
      voter TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    )
  `).run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS vote_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voteId INTEGER NOT NULL,
      user TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    )
  `).run();
  // Add columns if missing (for migration)
  try { await db.prepare("ALTER TABLE votes ADD COLUMN expiresAt INTEGER").run(); } catch {}
  try { await db.prepare("ALTER TABLE votes ADD COLUMN anonymous INTEGER DEFAULT 0").run(); } catch {}
};

const autoCloseExpired = async (db: any) => {
  const now = Date.now();
  const { results: expired } = await db.prepare(
    "SELECT * FROM votes WHERE active = 1 AND expiresAt IS NOT NULL AND expiresAt < ?"
  ).bind(now).all();

  for (const vote of expired) {
    // Close the vote
    await db.prepare("UPDATE votes SET active = 0 WHERE id = ?").bind(vote.id).run();

    // Get results for notice
    const { results: options } = await db.prepare(
      "SELECT * FROM vote_options WHERE voteId = ?"
    ).bind(vote.id).all();

    const optResults = await Promise.all(
      options.map(async (opt: any) => {
        const { results: voters } = await db.prepare(
          "SELECT voter FROM vote_records WHERE optionId = ?"
        ).bind(opt.id).all();
        return { label: opt.label, count: voters.length };
      })
    );
    optResults.sort((a: any, b: any) => b.count - a.count);

    // Auto-create notice (valid for 1 month)
    const noticeContent = `[투표 자동완료] ${vote.title}\n` +
      optResults.map((r: any, i: number) => `${i + 1}. ${r.label} - ${r.count}표`).join('\n');
    const dateStr = new Date().toLocaleDateString('ko-KR', {
      year: '2-digit', month: '2-digit', day: '2-digit'
    }).replace(/\. /g, '.').replace(/\.$/, '');

    try {
      await db.prepare(`
        CREATE TABLE IF NOT EXISTS notices (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user TEXT, content TEXT, date TEXT,
          type TEXT DEFAULT 'general',
          meetingDate TEXT, timestamp INTEGER,
          expiresAt INTEGER
        )
      `).run();
      try { await db.prepare("ALTER TABLE notices ADD COLUMN expiresAt INTEGER").run(); } catch {}

      await db.prepare(
        "INSERT INTO notices (user, content, date, type, timestamp, expiresAt) VALUES (?, ?, ?, 'general', ?, ?)"
      ).bind(vote.createdBy, noticeContent, dateStr, Date.now(), Date.now() + ONE_MONTH_MS).run();
    } catch (e) {
      console.error('Auto-notice creation failed:', e);
    }
  }
};

// GET: 투표 목록 (활성 + 최근 완료)
export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const { env } = context;
    await ensureTables(env.DB);
    await autoCloseExpired(env.DB);

    const { results: votes } = await env.DB.prepare(
      "SELECT * FROM votes ORDER BY active DESC, createdAt DESC LIMIT 50"
    ).all();

    const votesWithData = await Promise.all(
      votes.map(async (vote: any) => {
        const { results: options } = await env.DB.prepare(
          "SELECT * FROM vote_options WHERE voteId = ?"
        ).bind(vote.id).all();

        const optionsWithVoters = await Promise.all(
          options.map(async (opt: any) => {
            const { results: voters } = await env.DB.prepare(
              "SELECT voter FROM vote_records WHERE optionId = ?"
            ).bind(opt.id).all();
            return {
              id: opt.id.toString(),
              label: opt.label,
              voters: vote.anonymous ? voters.map(() => '익명') : voters.map((v: any) => v.voter)
            };
          })
        );

        const { results: comments } = await env.DB.prepare(
          "SELECT * FROM vote_comments WHERE voteId = ? ORDER BY createdAt ASC"
        ).bind(vote.id).all();

        return {
          id: vote.id,
          title: vote.title,
          options: optionsWithVoters,
          createdBy: vote.createdBy,
          createdAt: vote.createdAt,
          expiresAt: vote.expiresAt,
          active: vote.active === 1,
          isMeetingVote: vote.isMeetingVote === 1,
          meetingLocation: vote.meetingLocation,
          anonymous: vote.anonymous === 1,
          comments: comments.map((c: any) => ({
            id: c.id, voteId: c.voteId, user: c.user,
            content: c.content, createdAt: c.createdAt
          }))
        };
      })
    );

    return successResponse(votesWithData);
  } catch (e: any) {
    return errorResponse(e.message);
  }
};

// POST: 새 투표 생성, 투표 참여, 댓글 추가
export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;
    await ensureTables(env.DB);
    const body = await request.json() as any;

    // 댓글 추가 (로그인 사용자 누구나)
    if (body.action === 'comment' && body.voteId && body.user && body.content) {
      await env.DB.prepare(
        "INSERT INTO vote_comments (voteId, user, content, createdAt) VALUES (?, ?, ?, ?)"
      ).bind(body.voteId, body.user, body.content.slice(0, 500), Date.now()).run();
      return successResponse({ success: true });
    }

    // 투표 참여 (누구나)
    if (body.voteId && body.optionId && body.voter) {
      await env.DB.prepare(
        "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
      ).bind(body.voteId, body.voter).run();
      await env.DB.prepare(
        "INSERT INTO vote_records (voteId, optionId, voter, timestamp) VALUES (?, ?, ?, ?)"
      ).bind(body.voteId, body.optionId, body.voter, Date.now()).run();
      return successResponse();
    }

    // 새 투표 생성 (관리자)
    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const { title, options, createdBy, isMeetingVote, meetingLocation, anonymous } = body;
    const now = Date.now();
    const expiresAt = now + ONE_WEEK_MS;

    const result = await env.DB.prepare(
      "INSERT INTO votes (title, createdBy, createdAt, expiresAt, active, isMeetingVote, meetingLocation, anonymous) VALUES (?, ?, ?, ?, 1, ?, ?, ?)"
    ).bind(title, createdBy, now, expiresAt, isMeetingVote ? 1 : 0, meetingLocation || null, anonymous ? 1 : 0).run();

    const voteId = result.meta?.last_row_id;
    for (const opt of options) {
      await env.DB.prepare(
        "INSERT INTO vote_options (voteId, label) VALUES (?, ?)"
      ).bind(voteId, opt).run();
    }

    return successResponse({ success: true, voteId });
  } catch (e: any) {
    return errorResponse(e.message);
  }
};

// PUT: 투표 상태 변경 (관리자 종료 + 공지 자동등록)
export const onRequestPut: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;
    await ensureTables(env.DB);
    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const body = await request.json() as any;
    if (!id) return errorResponse("ID required", 400);

    const existingVote = await env.DB.prepare(
      "SELECT * FROM votes WHERE id = ?"
    ).bind(id).first() as any;
    if (!existingVote) return errorResponse("Vote not found", 404);

    // 관리자 완료 처리
    if (body.active === false && existingVote.active === 1) {
      await env.DB.prepare("UPDATE votes SET active = 0 WHERE id = ?").bind(id).run();

      // 결과 집계 후 공지 자동등록 (1달간)
      const { results: options } = await env.DB.prepare(
        "SELECT * FROM vote_options WHERE voteId = ?"
      ).bind(id).all();
      const optResults = await Promise.all(
        options.map(async (opt: any) => {
          const { results: voters } = await env.DB.prepare(
            "SELECT voter FROM vote_records WHERE optionId = ?"
          ).bind(opt.id).all();
          return { label: opt.label, count: voters.length };
        })
      );
      optResults.sort((a: any, b: any) => b.count - a.count);

      const noticeContent = `[투표 완료] ${existingVote.title}\n` +
        optResults.map((r: any, i: number) => `${i + 1}. ${r.label} - ${r.count}표`).join('\n');
      const dateStr = new Date().toLocaleDateString('ko-KR', {
        year: '2-digit', month: '2-digit', day: '2-digit'
      }).replace(/\. /g, '.').replace(/\.$/, '');

      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS notices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user TEXT, content TEXT, date TEXT,
            type TEXT DEFAULT 'general',
            meetingDate TEXT, timestamp INTEGER, expiresAt INTEGER
          )
        `).run();
        try { await env.DB.prepare("ALTER TABLE notices ADD COLUMN expiresAt INTEGER").run(); } catch {}
        await env.DB.prepare(
          "INSERT INTO notices (user, content, date, type, timestamp, expiresAt) VALUES (?, ?, ?, 'general', ?, ?)"
        ).bind(existingVote.createdBy, noticeContent, dateStr, Date.now(), Date.now() + ONE_MONTH_MS).run();
      } catch {}

      return successResponse({ closed: true });
    }

    // 기타 수정 (제목, 옵션 등)
    const nextTitle = body.title?.trim() || existingVote.title;
    const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : existingVote.active;
    const nextIsMeeting = body.isMeetingVote !== undefined ? (body.isMeetingVote ? 1 : 0) : existingVote.isMeetingVote;
    const nextLocation = body.meetingLocation !== undefined ? (body.meetingLocation || null) : existingVote.meetingLocation;
    const nextAnon = body.anonymous !== undefined ? (body.anonymous ? 1 : 0) : existingVote.anonymous;

    await env.DB.prepare(
      "UPDATE votes SET title = ?, active = ?, isMeetingVote = ?, meetingLocation = ?, anonymous = ? WHERE id = ?"
    ).bind(nextTitle, nextActive, nextIsMeeting, nextLocation, nextAnon, id).run();

    if (Array.isArray(body.options)) {
      const labels = body.options.map((o: any) => String(o ?? '').trim()).filter(Boolean);
      if (labels.length >= 2) {
        const { results: existing } = await env.DB.prepare(
          "SELECT id FROM vote_options WHERE voteId = ? ORDER BY id ASC"
        ).bind(id).all();
        for (let i = 0; i < labels.length; i++) {
          const ex = existing[i] as any;
          if (ex) {
            await env.DB.prepare("UPDATE vote_options SET label = ? WHERE id = ?").bind(labels[i], ex.id).run();
          } else {
            await env.DB.prepare("INSERT INTO vote_options (voteId, label) VALUES (?, ?)").bind(id, labels[i]).run();
          }
        }
        for (let i = labels.length; i < existing.length; i++) {
          const del = existing[i] as any;
          await env.DB.prepare("DELETE FROM vote_records WHERE optionId = ?").bind(del.id).run();
          await env.DB.prepare("DELETE FROM vote_options WHERE id = ?").bind(del.id).run();
        }
      }
    }
    return successResponse();
  } catch (e: any) { return errorResponse(e.message); }
};

// DELETE: 투표 삭제 또는 투표 취소
export const onRequestDelete: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;
    await ensureTables(env.DB);
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const admin = url.searchParams.get("admin") === "true";

    if (id && admin) {
      if (!(await verifyAdmin(request, env))) return unauthorizedResponse();
      await env.DB.prepare("DELETE FROM vote_comments WHERE voteId = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM vote_records WHERE voteId = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM vote_options WHERE voteId = ?").bind(id).run();
      await env.DB.prepare("DELETE FROM votes WHERE id = ?").bind(id).run();
      return successResponse();
    }

    const body = await request.json() as any;
    const { voteId, voter } = body;
    if (!voteId || !voter) return errorResponse("voteId and voter required", 400);
    await env.DB.prepare(
      "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
    ).bind(voteId, voter).run();
    return successResponse();
  } catch (e: any) { return errorResponse(e.message); }
};
