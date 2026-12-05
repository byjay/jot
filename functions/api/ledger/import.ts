import { ensureSchema, fail, guardAdmin, logActivity, ok, readJson, type AppEnv } from '../_guard';

interface ImportBody {
  transactions?: {
    id?: string | number;
    date?: string;
    transactionTime?: string;
    rawContent?: string;
    content?: string;
    withdrawal?: number;
    deposit?: number;
    balance?: number;
    memo?: string;
  }[];
  mode?: 'append' | 'replace';
}

const num = (value: unknown) => {
  const n = Number(String(value ?? 0).replace(/[^0-9-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const keyOf = (tx: { date: string; transactionTime: string; content: string; deposit: number; withdrawal: number; balance: number }) =>
  `${tx.date}|${tx.transactionTime}|${tx.deposit}|${tx.withdrawal}|${tx.balance}|${tx.content}`;

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;

  try {
    await ensureSchema(env);
    const body = await readJson<ImportBody>(request, 8_000_000);
    const rows = Array.isArray(body.transactions) ? body.transactions : [];
    if (!rows.length) return fail('가져올 거래가 없습니다.', 400);
    if (rows.length > 2000) return fail('한 번에 2,000건까지만 반영할 수 있습니다.', 400);

    const mode = body.mode === 'replace' ? 'replace' : 'append';
    const normalized = rows.map((row) => ({
      id: String(row.id || `${String(row.date || '').replace(/[^0-9]/g, '')}${(row.transactionTime || '').replace(':', '')}${num(row.balance)}${row.content || ''}`),
      date: String(row.date || '').trim(),
      transactionTime: String(row.transactionTime || ''),
      rawContent: String(row.rawContent || row.content || ''),
      content: String(row.content || row.rawContent || '').trim(),
      withdrawal: Math.max(0, num(row.withdrawal)),
      deposit: Math.max(0, num(row.deposit)),
      balance: num(row.balance),
      memo: String(row.memo || ''),
    })).filter((row) => /^\d{2,4}[.\-/]\d{1,2}[.\-/]\d{1,2}/.test(row.date) && row.content);

    if (!normalized.length) return fail('유효한 거래를 찾지 못했습니다. 날짜·내용 열을 확인해 주세요.', 400);

    // 병합 키 기준 중복 제거(같은 날·시간·금액·잔액·내용).
    const unique = new Map<string, typeof normalized[number]>();
    for (const tx of normalized) unique.set(keyOf(tx), tx);
    const list = Array.from(unique.values());

    let inserted = 0;
    if (mode === 'replace') {
      await env.DB.prepare('DELETE FROM transactions').run();
    }

    const statements = list.map((tx) =>
      env.DB.prepare(
        `INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET date=excluded.date, transactionTime=excluded.transactionTime,
           rawContent=excluded.rawContent, content=excluded.content, withdrawal=excluded.withdrawal,
           deposit=excluded.deposit, balance=excluded.balance, memo=excluded.memo`
      ).bind(tx.id, tx.date, tx.transactionTime, tx.rawContent, tx.content, tx.withdrawal, tx.deposit, tx.balance, tx.memo, Date.now())
    );

    for (let i = 0; i < statements.length; i += 40) {
      const chunk = statements.slice(i, i + 40);
      const results = await env.DB.batch(chunk);
      inserted += results.filter((r: { meta?: { changes?: number } }) => Number(r.meta?.changes || 0) > 0).length;
    }

    await logActivity(env, auth.m, mode === 'replace' ? 'LEDGER_REPLACE' : 'LEDGER_IMPORT', {
      uploaded: rows.length,
      inserted: list.length,
      mode,
    });

    return ok({ success: true, inserted: list.length, total: list.length, mode });
  } catch (error) {
    return fail((error as Error).message || '장부를 반영하지 못했습니다.', 400);
  }
};
