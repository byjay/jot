import { fail, guardAdmin, logActivity, ok, type AppEnv } from '../../api/_guard';

export const onRequestDelete: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  const name = decodeURIComponent(String(params.name || '')).trim();
  if (!name) return fail('회원 이름이 없습니다.', 400);
  if (name === auth.m) return fail('본인 계정은 제외할 수 없습니다.', 400);
  try {
    await env.DB.prepare('DELETE FROM members WHERE name = ?').bind(name).run();
    await logActivity(env, auth.m, 'MEMBER_REMOVE', { name });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '회원을 제외하지 못했습니다.', 400);
  }
};
