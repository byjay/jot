import { fail, guardAdmin, logActivity, ok, type AppEnv } from '../_guard';

export const onRequestDelete: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  const id = Number(params.id);
  if (!id) return fail('일정 ID가 올바르지 않습니다.', 400);
  try {
    await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(id).run();
    await logActivity(env, auth.m, 'EVENT_DELETE', { id });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '일정을 삭제하지 못했습니다.', 400);
  }
};
