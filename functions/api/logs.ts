import { ensureSchema, fail, guardAdmin, logActivity, ok, readJson, type AppEnv } from './_guard';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const url = new URL(request.url);
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') || 80)));
    const { results } = await env.DB.prepare(
      'SELECT id, user, action, metadata, timestamp FROM activity_logs ORDER BY timestamp DESC LIMIT ?'
    )
      .bind(limit)
      .all();
    return ok(results || []);
  } catch (error) {
    return fail((error as Error).message || '로그를 불러오지 못했습니다.', 400);
  }
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<{ action?: string; metadata?: unknown }>(request);
    const action = String(body.action || '').slice(0, 80);
    if (!action) return fail('action이 필요합니다.', 400);
    await logActivity(env, auth.m, action, body.metadata);
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '로그를 저장하지 못했습니다.', 400);
  }
};
