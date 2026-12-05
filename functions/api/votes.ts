import { ensureSchema, fail, guardAdmin, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getVotes } from './_repo';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getVotes(env, auth.m));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<{ title?: string; options?: string[]; isMeetingVote?: boolean; meetingLocation?: string }>(request);
    const title = String(body.title || '').trim();
    const options = (Array.isArray(body.options) ? body.options : []).map((o) => String(o).trim()).filter(Boolean);
    if (!title) return fail('투표 제목을 입력해 주세요.', 400);
    if (options.length < 2) return fail('투표 항목은 2개 이상이어야 합니다.', 400);
    if (options.length > 10) return fail('투표 항목은 10개까지 가능합니다.', 400);

    const createdAt = Date.now();
    const result = await env.DB.prepare(
      'INSERT INTO votes (title, createdBy, createdAt, active, isMeetingVote, meetingLocation) VALUES (?, ?, ?, 1, ?, ?)'
    )
      .bind(title.slice(0, 200), auth.m, createdAt, body.isMeetingVote ? 1 : 0, body.meetingLocation ? String(body.meetingLocation).slice(0, 80) : null)
      .run();
    const voteId = Number(result.meta?.last_row_id || 0);
    for (const option of options) {
      await env.DB.prepare('INSERT INTO vote_options (voteId, label) VALUES (?, ?)').bind(voteId, option.slice(0, 100)).run();
    }
    await logActivity(env, auth.m, 'VOTE_CREATE', { id: voteId, title, options: options.length });
    return ok({ success: true, id: voteId }, 201);
  } catch (error) {
    return fail((error as Error).message || '투표를 만들지 못했습니다.', 400);
  }
};
