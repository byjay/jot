import { ensureSchema, fail, guardAdmin, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getLedger } from './_repo';

interface TxInput {
  id?: string | number;
  date?: string;
  transactionTime?: string;
  rawContent?: string;
  content?: string;
  withdrawal?: number;
  deposit?: number;
  balance?: number;
  memo?: string;
}

const normalize = (tx: TxInput) => {
  const date = String(tx.date || '').trim();
  const content = String(tx.content || tx.rawContent || '').trim();
  if (!/^\d{2,4}[.\-/]\d{1,2}[.\-/]\d{1,2}/.test(date)) throw new Error('거래일 형식이 올바르지 않습니다.');
  if (!content) throw new Error('거래 내용이 비어 있습니다.');
  const num = (value: unknown) => {
    const n = Number(String(value ?? 0).replace(/[^0-9-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  return {
    id: String(tx.id || `${date.replace(/[^0-9]/g, '')}${(tx.transactionTime || '').replace(':', '')}${num(tx.balance)}${content}`),
    date,
    transactionTime: String(tx.transactionTime || ''),
    rawContent: String(tx.rawContent || content),
    content,
    withdrawal: Math.max(0, num(tx.withdrawal)),
    deposit: Math.max(0, num(tx.deposit)),
    balance: num(tx.balance),
    memo: String(tx.memo || ''),
  };
};

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getLedger(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<TxInput>(request);
    const tx = normalize(body);
    await env.DB.prepare(
      `INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET date=excluded.date, transactionTime=excluded.transactionTime,
         rawContent=excluded.rawContent, content=excluded.content, withdrawal=excluded.withdrawal,
         deposit=excluded.deposit, balance=excluded.balance, memo=excluded.memo`
    )
      .bind(tx.id, tx.date, tx.transactionTime, tx.rawContent, tx.content, tx.withdrawal, tx.deposit, tx.balance, tx.memo, Date.now())
      .run();
    await logActivity(env, auth.m, 'LEDGER_ADD', { date: tx.date, content: tx.content, deposit: tx.deposit, withdrawal: tx.withdrawal });
    return ok({ success: true, transaction: tx }, 201);
  } catch (error) {
    return fail((error as Error).message || '거래를 저장하지 못했습니다.', 400);
  }
};
