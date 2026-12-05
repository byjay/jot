import { ensureSchema, fail, guardMemberWrite, logActivity, ok, readJson, type AppEnv } from '../_guard';

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardMemberWrite(request, env);
  if (auth instanceof Response) return auth;
  const voteId = Number(params.id);
  if (!voteId) return fail('투표 ID가 올바르지 않습니다.', 400);
  try {
    await ensureSchema(env);
    const body = await readJson<{ action?: string; optionId?: number }>(request);
    const vote = await env.DB.prepare('SELECT id, title, active FROM votes WHERE id = ?').bind(voteId).first<{ id: number; title: string; active: number }>();
    if (!vote) return fail('투표를 찾지 못했습니다.', 404);

    if (body.action === 'vote') {
      if (!vote.active) return fail('마감된 투표입니다.', 400);
      const optionId = Number(body.optionId);
      const option = await env.DB.prepare('SELECT id FROM vote_options WHERE id = ? AND voteId = ?').bind(optionId, voteId).first();
      if (!option) return fail('투표 항목이 올바르지 않습니다.', 400);
      const existing = await env.DB.prepare('SELECT id FROM vote_records WHERE voteId = ? AND voter = ?').bind(voteId, auth.m).first<{ id: number }>();
      if (existing) {
        await env.DB.prepare('UPDATE vote_records SET optionId = ?, timestamp = ? WHERE id = ?').bind(optionId, Date.now(), existing.id).run();
      } else {
        await env.DB.prepare('INSERT INTO vote_records (voteId, optionId, voter, timestamp) VALUES (?, ?, ?, ?)').bind(voteId, optionId, auth.m, Date.now()).run();
      }
      await logActivity(env, auth.m, 'VOTE_CAST', { voteId, optionId });
      return ok({ success: true });
    }

    if (body.action === 'close') {
      if (auth.r !== 'admin') return fail('투표 마감은 관리자만 할 수 있습니다.', 403);
      await env.DB.prepare('UPDATE votes SET active = 0 WHERE id = ?').bind(voteId).run();
      const { results: options } = await env.DB.prepare('SELECT id, label FROM vote_options WHERE voteId = ?').bind(voteId).all<{ id: number; label: string }>();
      const { results: records } = await env.DB.prepare('SELECT optionId FROM vote_records WHERE voteId = ?').bind(voteId).all<{ optionId: number }>();
      const lines = (options || []).map((option) => {
        const count = (records || []).filter((record) => Number(record.optionId) === Number(option.id)).length;
        return `${option.label}: ${count}표`;
      });
      const content = `[투표 결과] ${vote.title}\n${lines.join('\n')}`;
      const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
      await env.DB.prepare('INSERT INTO notices (user, content, date, timestamp, type) VALUES (?, ?, ?, ?, ?)')
        .bind(
          auth.m,
          content,
          `${String(now.getUTCFullYear()).slice(2)}. ${String(now.getUTCMonth() + 1).padStart(2, '0')}. ${String(now.getUTCDate()).padStart(2, '0')}.`,
          Date.now(),
          'general'
        )
        .run();
      await logActivity(env, auth.m, 'VOTE_CLOSE', { voteId });
      return ok({ success: true });
    }

    return fail('알 수 없는 요청입니다.', 400);
  } catch (error) {
    return fail((error as Error).message || '투표를 처리하지 못했습니다.', 400);
  }
};
