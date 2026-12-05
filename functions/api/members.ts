import { ensureSchema, fail, guardAdmin, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getMembers } from './_repo';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getMembers(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<{ name?: string }>(request);
    const name = String(body.name || '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 20) return fail('회원 이름을 확인해 주세요(20자 이하).', 400);
    await env.DB.prepare('INSERT INTO members (name, joined_at, active) VALUES (?, ?, 1) ON CONFLICT(name) DO UPDATE SET active = 1')
      .bind(name, new Date().toISOString().slice(0, 10))
      .run();
    await logActivity(env, auth.m, 'MEMBER_ADD', { name });
    return ok({ success: true, name }, 201);
  } catch (error) {
    return fail((error as Error).message || '회원을 추가하지 못했습니다.', 400);
  }
};
