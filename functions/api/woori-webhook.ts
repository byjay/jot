import { ensureSchema, fail, ok, type AppEnv } from './_guard';
import { getMeetingSplits, safeParse } from './_repo';

interface WebhookTx {
  id?: string | number;
  datetime?: string;
  date?: string;
  time?: string;
  content?: string;
  description?: string;
  withdrawal?: number;
  deposit?: number;
  balance?: number;
  memo?: string;
}

interface WebhookBody {
  id?: string;
  account?: string;
  transactions?: WebhookTx[];
}

const enc = new TextEncoder();

const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');

const timingSafe = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const sign = async (secret: string, payload: string) => {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(payload)));
};

const sha256 = async (payload: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(payload)));

const num = (value: unknown) => {
  const n = Number(String(value ?? 0).replace(/[^0-9-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const normalizeDate = (raw?: string) => {
  const text = String(raw || '').trim();
  const match = text.match(/(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!match) return null;
  let year = Number(match[1]);
  if (year < 100) year += 2000;
  return {
    date: `${String(year).slice(2)}.${String(match[2]).padStart(2, '0')}.${String(match[3]).padStart(2, '0')}`,
    key: `${year}-${String(match[2]).padStart(2, '0')}`,
    time: (text.match(/(\d{1,2}:\d{1,2})/)?.[1] || '').padStart(5, '0'),
  };
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  if (!env.WOORI_WEBHOOK_SECRET) return fail('웹훅 비밀이 설정되지 않았습니다.', 503);

  const raw = await request.text();
  if (raw.length > 2_000_000) return fail('요청이 너무 큽니다.', 413);

  const signature = (request.headers.get('X-Woori-Signature') || '').toLowerCase();
  const timestamp = request.headers.get('X-Woori-Timestamp') || '';
  if (!signature || !timestamp) return fail('서명 헤더가 없습니다.', 401);

  const ts = Number(timestamp);
  const seconds = ts > 1e12 ? ts / 1000 : ts;
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return fail('서명 유효 시간이 지났습니다.', 401);

  const expected = await sign(env.WOORI_WEBHOOK_SECRET, `${timestamp}.${raw}`);
  if (!timingSafe(expected, signature)) return fail('서명이 올바르지 않습니다.', 401);

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return fail('JSON 형식이 올바르지 않습니다.', 400);
  }

  const rows = Array.isArray(body.transactions) ? body.transactions : [];
  if (!rows.length) return fail('거래 내역이 없습니다.', 400);

  await ensureSchema(env);
  const eventId = String(body.id || (await sha256(raw))).slice(0, 120);
  const seen = await env.DB.prepare('SELECT id FROM webhook_events WHERE id = ?').bind(eventId).first();
  if (seen) return ok({ success: true, duplicate: true, inserted: 0 });

  let inserted = 0;
  const splits = await getMeetingSplits(env);
  const touchedSplits = new Set<string>();

  for (const tx of rows) {
    const parsedDate = normalizeDate(tx.datetime || tx.date);
    if (!parsedDate) continue;
    const content = String(tx.content || tx.description || '').trim();
    if (!content) continue;
    const deposit = Math.max(0, num(tx.deposit));
    const withdrawal = Math.max(0, num(tx.withdrawal));
    const balance = num(tx.balance);
    const id = String(tx.id || `${parsedDate.date.replace(/\./g, '')}${parsedDate.time.replace(':', '')}${balance}${content}`);

    const result = await env.DB.prepare(
      `INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`
    )
      .bind(id, parsedDate.date, parsedDate.time, content, content, withdrawal, deposit, balance, String(tx.memo || ''), Date.now())
      .run();
    if (Number(result.meta?.changes || 0) > 0) inserted += 1;

    // 입금이면 최신 정산의 해당 회원을 납부완료로 자동 갱신
    if (deposit > 0) {
      for (const [key, split] of Object.entries(splits) as [string, any][]) {
        if (split.meetingKey !== parsedDate.key) continue;
        const member = Object.values(split.members || {}).find((row: any) => row.member && content.includes(row.member)) as any;
        if (!member) continue;
        const target = Number(member.targetAmount || split.baseAmount || 0);
        if (deposit >= target && member.status !== 'paid') {
          member.status = 'paid';
          member.amount = deposit;
          member.note = '우리은행 입금 자동 확인';
          split.updatedAt = Date.now();
          touchedSplits.add(key);
        }
      }
    }
  }

  for (const key of touchedSplits) {
    const split = (splits as any)[key];
    await env.DB.prepare(
      'INSERT INTO meeting_splits (meeting_key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(meeting_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at'
    )
      .bind(key, JSON.stringify(split), Date.now())
      .run();
  }

  await env.DB.prepare('INSERT INTO webhook_events (id, received_at) VALUES (?, ?)').bind(eventId, Date.now()).run();
  await env.DB.prepare('INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)')
    .bind('우리은행', 'WOORI_WEBHOOK', JSON.stringify({ eventId, inserted, splits: Array.from(touchedSplits) }), Date.now())
    .run();

  return ok({ success: true, inserted, splits: Array.from(touchedSplits) });
};

export const onRequestGet: PagesFunction<AppEnv> = async () =>
  ok({ status: 'ready', method: 'POST', signature: 'HMAC-SHA256 X-Woori-Signature over "<timestamp>.<body>"' }, 200);
