import { ensureSchema, fail, guardMemberWrite, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getClaims } from './_repo';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getClaims(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardMemberWrite(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<{ user?: string; content?: string; amount?: number; receiptUrl?: string; receiptId?: number }>(request, 3_000_000);
    const content = String(body.content || '').trim();
    if (!content) return fail('청구 내용을 입력해 주세요.', 400);
    const user = auth.r === 'admin' ? String(body.user || auth.m).trim() : auth.m;
    const createdAt = Date.now();
    const result = await env.DB.prepare(
      'INSERT INTO claims (user, content, amount, receiptUrl, status, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(
        user,
        content.slice(0, 500),
        Math.max(0, Number(String(body.amount ?? 0).replace(/[^0-9]/g, '')) || 0),
        String(body.receiptUrl || '').slice(0, 2_400_000) || null,
        'PENDING',
        createdAt
      )
      .run();
    await logActivity(env, auth.m, 'CLAIM_CREATE', { id: result.meta?.last_row_id, amount: body.amount });
    return ok({ success: true, id: result.meta?.last_row_id }, 201);
  } catch (error) {
    return fail((error as Error).message || '청구를 등록하지 못했습니다.', 400);
  }
};
