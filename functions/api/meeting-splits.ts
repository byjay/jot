import { ensureSchema, fail, guardAdmin, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getMeetingSplits, safeParse } from './_repo';

interface SplitBody {
  meetingKey?: string;
  meetingTitle?: string;
  baseAmount?: number;
  meetingDate?: string;
  members?: Record<string, { member?: string; status?: string; amount?: number; targetAmount?: number; note?: string }>;
}

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getMeetingSplits(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardAdmin(request, env);
  if (auth instanceof Response) return auth;
  try {
    await ensureSchema(env);
    const body = await readJson<SplitBody>(request);
    const key = String(body.meetingKey || '').trim();
    if (!/^\d{4}-\d{2}$/.test(key)) return fail('정산 월(YYYY-MM)이 올바르지 않습니다.', 400);
    const baseAmount = Math.max(0, Number(body.baseAmount || 0));
    if (body.members && typeof body.members !== 'object') return fail('회원 정산 데이터가 올바르지 않습니다.', 400);

    const members: Record<string, unknown> = {};
    for (const [name, row] of Object.entries(body.members || {})) {
      if (!name) continue;
      const status = row?.status === 'paid' || row?.status === 'absent' ? row.status : 'unpaid';
      members[name] = {
        member: name,
        status,
        amount: status === 'absent' ? 0 : Math.max(0, Number(row?.amount || 0)),
        targetAmount: status === 'absent' ? 0 : Math.max(0, Number(row?.targetAmount ?? baseAmount)),
        note: String(row?.note || '').slice(0, 200),
      };
    }

    const payload = {
      meetingKey: key,
      meetingTitle: String(body.meetingTitle || `${key.slice(0, 4)}년 ${Number(key.slice(5))}월 정규모임 갹출`).slice(0, 120),
      baseAmount,
      meetingDate: String(body.meetingDate || `${key}-01`).slice(0, 10),
      updatedAt: Date.now(),
      members,
    };

    await env.DB.prepare(
      `INSERT INTO meeting_splits (meeting_key, payload, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(meeting_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    )
      .bind(key, JSON.stringify(payload), payload.updatedAt)
      .run();

    await logActivity(env, auth.m, 'MEETING_SPLIT_SAVE', {
      meetingKey: key,
      baseAmount,
      members: Object.keys(members).length,
      paid: Object.values(members).filter((m) => (m as { status: string }).status === 'paid').length,
    });

    return ok({ success: true, split: safeParse(JSON.stringify(payload)) }, 201);
  } catch (error) {
    return fail((error as Error).message || '정산을 저장하지 못했습니다.', 400);
  }
};
