import { ensureSchema, fail, guardAdmin, logActivity, ok, type AppEnv } from '../_guard';

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const { results } = await env.DB.prepare('SELECT id, items, name, merchant, amount FROM receipts').all<any>();
    let updated = 0;
    for (const row of results || []) {
      const items = String(row.items || '').trim() || String(row.name || row.merchant || '').trim();
      await env.DB.prepare('UPDATE receipts SET items = ?, analyzed = 1 WHERE id = ?').bind(items, row.id).run();
      updated += 1;
    }
    await logActivity(env, auth.m, 'RECEIPT_REINDEX', { updated });
    return ok({ success: true, updated });
  } catch (error) {
    return fail((error as Error).message || '영수증을 정리하지 못했습니다.', 400);
  }
};
