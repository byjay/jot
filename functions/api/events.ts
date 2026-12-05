import { ensureSchema, fail, guardAdmin, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getEvents } from './_repo';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getEvents(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<{ date?: string; title?: string }>(request);
    const date = String(body.date || '').slice(0, 10);
    const title = String(body.title || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('날짜가 올바르지 않습니다.', 400);
    if (!title) return fail('일정 제목을 입력해 주세요.', 400);
    const result = await env.DB.prepare('INSERT INTO events (user, date, title, timestamp) VALUES (?, ?, ?, ?)')
      .bind(auth.m, date, title.slice(0, 120), Date.now())
      .run();
    await logActivity(env, auth.m, 'EVENT_CREATE', { date, title });
    return ok({ success: true, id: result.meta?.last_row_id }, 201);
  } catch (error) {
    return fail((error as Error).message || '일정을 등록하지 못했습니다.', 400);
  }
};
