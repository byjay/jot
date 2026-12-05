import { ensureSchema, fail, guardSession, logActivity, ok, readJson, type AppEnv } from '../_guard';
import { canWriteNotices } from '../notices';

interface PatchBody {
  content?: string;
  meetingDate?: string | null;
  meetingTime?: string | null;
  meetingLocation?: string | null;
  expired?: boolean;
}

export const onRequestPatch: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  if (auth.r !== 'admin' && !canWriteNotices(auth.m)) return fail('공지 수정 권한이 없습니다.', 403);

  const id = Number(params.id);
  if (!id) return fail('공지 ID가 올바르지 않습니다.', 400);

  try {
    await ensureSchema(env);
    const body = await readJson<PatchBody>(request);
    const existing = await env.DB.prepare('SELECT id FROM notices WHERE id = ?').bind(id).first();
    if (!existing) return fail('공지를 찾지 못했습니다.', 404);

    if (typeof body.expired === 'boolean') {
      await env.DB.prepare('UPDATE notices SET expiredAt = ? WHERE id = ?').bind(body.expired ? Date.now() : null, id).run();
      await logActivity(env, auth.m, body.expired ? 'NOTICE_UNPUBLISH' : 'NOTICE_REPUBLISH', { id });
      return ok({ success: true });
    }

    const content = String(body.content || '').trim();
    if (!content) return fail('공지 내용을 입력해 주세요.', 400);
    await env.DB.prepare(
      'UPDATE notices SET content = ?, meetingDate = COALESCE(?, meetingDate), meetingTime = COALESCE(?, meetingTime), meetingLocation = COALESCE(?, meetingLocation) WHERE id = ?'
    )
      .bind(content, body.meetingDate ?? null, body.meetingTime ?? null, body.meetingLocation ?? null, id)
      .run();
    await logActivity(env, auth.m, 'NOTICE_UPDATE', { id });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '공지를 수정하지 못했습니다.', 400);
  }
};

export const onRequestDelete: PagesFunction<AppEnv> = async ({ request, env, params }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;
  if (auth.r !== 'admin' && !canWriteNotices(auth.m)) return fail('공지 삭제 권한이 없습니다.', 403);
  const id = Number(params.id);
  if (!id) return fail('공지 ID가 올바르지 않습니다.', 400);
  try {
    await env.DB.prepare('DELETE FROM notices WHERE id = ?').bind(id).run();
    await logActivity(env, auth.m, 'NOTICE_DELETE', { id });
    return ok({ success: true });
  } catch (error) {
    return fail((error as Error).message || '공지를 삭제하지 못했습니다.', 400);
  }
};
