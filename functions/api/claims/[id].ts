import { fail, guardAdmin, logActivity, ok, readJson, type AppEnv } from '../_guard';

export const onRequestPatch: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  const id = Number(params.id);
  if (!id) return fail('청구 ID가 올바르지 않습니다.', 400);
  try {
    const body = await readJson<{ status?: string }>(request);
    const status = body.status === 'COMPLETED' ? 'COMPLETED' : body.status === 'PENDING' ? 'PENDING' : null;
    if (!status) return fail('상태 값이 올바르지 않습니다.', 400);
    await env.DB.prepare('UPDATE claims SET status = ? WHERE id = ?').bind(status, id).run();
    await logActivity(env, auth.m, 'CLAIM_STATUS', { id, status });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '청구 상태를 바꾸지 못했습니다.', 400);
  }
};
