import { ensureSchema, fail, guardMemberWrite, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getReceipts } from './_repo';

interface ReceiptBody {
  name?: string;
  user?: string;
  date?: string;
  dataUrl?: string;
  amount?: number;
  items?: string;
  purchaseDate?: string;
  category?: string;
  merchant?: string;
}

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getReceipts(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardMemberWrite(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<ReceiptBody>(request, 3_000_000);
    const dataUrl = String(body.dataUrl || '');
    if (!dataUrl.startsWith('data:image/')) return fail('영수증 이미지가 필요합니다.', 400);
    if (dataUrl.length > 2_400_000) return fail('이미지가 너무 큽니다. 다시 촬영해 주세요.', 413);

    const user = auth.r === 'admin' ? String(body.user || auth.m).trim() : auth.m;
    const amount = Math.max(0, Number(String(body.amount ?? 0).replace(/[^0-9]/g, '')) || 0);
    const createdAt = Date.now();
    const result = await env.DB.prepare(
      `INSERT INTO receipts (name, user, date, dataUrl, amount, items, purchaseDate, category, analyzed, merchant, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        String(body.name || body.merchant || '영수증').slice(0, 80),
        user,
        String(body.date || new Date().toISOString().slice(2, 10).replace(/-/g, '.')).slice(0, 20),
        dataUrl,
        amount,
        String(body.items || '').slice(0, 500),
        String(body.purchaseDate || '').slice(0, 10),
        String(body.category || '기타').slice(0, 30),
        0,
        String(body.merchant || '').slice(0, 80),
        createdAt
      )
      .run();

    await logActivity(env, auth.m, 'RECEIPT_UPLOAD', { id: result.meta?.last_row_id, amount, user });
    return ok({ success: true, id: result.meta?.last_row_id }, 201);
  } catch (error) {
    return fail((error as Error).message || '영수증을 저장하지 못했습니다.', 400);
  }
};
