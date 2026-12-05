import { ensureSchema, fail, guardSession, logActivity, ok, type AppEnv } from '../_guard';

export const onRequestDelete: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  const id = Number(params.id);
  if (!id) return fail('영수증 ID가 올바르지 않습니다.', 400);
  try {
    await ensureSchema(env);
    const row = await env.DB.prepare('SELECT user FROM receipts WHERE id = ?').bind(id).first<{ user: string }>();
    if (!row) return fail('영수증을 찾지 못했습니다.', 404);
    if (auth.r !== 'admin' && row.user !== auth.m) return fail('본인 영수증만 삭제할 수 있습니다.', 403);
    await env.DB.prepare('DELETE FROM receipts WHERE id = ?').bind(id).run();
    await logActivity(env, auth.m, 'RECEIPT_DELETE', { id });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '영수증을 삭제하지 못했습니다.', 400);
  }
};
