import { ensureSchema, fail, guardSession, logActivity, ok, readJson, type AppEnv } from './_guard';
import { getNotices } from './_repo';

interface NoticeBody {
  type?: 'general' | 'meeting';
  content?: string;
  meetingDate?: string | null;
  meetingTime?: string | null;
  meetingLocation?: string | null;
  targetAmount?: number | null;
  memberCount?: number | null;
}

export const canWriteNotices = (name: string) => name === '김봉정' || name === '이한욱';

const formatDate = () => {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return `${String(now.getUTCFullYear()).slice(2)}. ${String(now.getUTCMonth() + 1).padStart(2, '0')}. ${String(now.getUTCDate()).padStart(2, '0')}.`;
};

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  await ensureSchema(env);
  return ok(await getNotices(env));
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  if (auth.r !== 'admin' && !canWriteNotices(auth.m)) return fail('공지 작성 권한이 없습니다.', 403);

  try {
    await ensureSchema(env);
    const body = await readJson<NoticeBody>(request);
    const content = String(body.content || '').trim();
    if (!content) return fail('공지 내용을 입력해 주세요.', 400);
    if (content.length > 4000) return fail('공지 내용이 너무 깁니다(4,000자 이하).', 400);
    const type = body.type === 'meeting' ? 'meeting' : 'general';
    if (type === 'meeting' && !body.meetingDate) return fail('모임 공지는 날짜가 필요합니다.', 400);

    const timestamp = Date.now();
    const result = await env.DB.prepare(
      `INSERT INTO notices (user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation, targetAmount, memberCount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        auth.m,
        content,
        formatDate(),
        timestamp,
        type,
        type === 'meeting' ? String(body.meetingDate).slice(0, 10) : null,
        type === 'meeting' ? String(body.meetingTime || '').slice(0, 5) || null : null,
        type === 'meeting' ? String(body.meetingLocation || '').trim() || null : null,
        body.targetAmount ?? null,
        body.memberCount ?? null
      )
      .run();

    // 모임 공지면 일정에도 자동 등록
    if (type === 'meeting') {
      await env.DB.prepare('INSERT INTO events (user, date, title, timestamp) VALUES (?, ?, ?, ?)')
        .bind(auth.m, String(body.meetingDate).slice(0, 10), content.slice(0, 80), timestamp)
        .run();
    }

    await logActivity(env, auth.m, 'NOTICE_CREATE', { type, content: content.slice(0, 80) });
    return ok({ success: true, id: result.meta?.last_row_id }, 201);
  } catch (error) {
    return fail((error as Error).message || '공지를 등록하지 못했습니다.', 400);
  }
};
