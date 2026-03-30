import { errorResponse, successResponse, unauthorizedResponse, verifyAdmin, type Env as BaseEnv } from './_utils';
import { resolveLoginMemberName } from '../../services/memberAccess';

interface Env extends BaseEnv {
  KAKAO_REST_API_KEY?: string;
}

const ensureKakaoTokenTable = async (env: Env) => {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS kakao_tokens (
      member_name TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      refresh_expires_at INTEGER NOT NULL,
      kakao_id INTEGER DEFAULT 0,
      nickname TEXT DEFAULT '',
      account_name TEXT DEFAULT '',
      name_verified INTEGER DEFAULT 0,
      agreed_at INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL
    )
  `).run();

  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN account_name TEXT DEFAULT ''`).run().catch(() => undefined);
  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN name_verified INTEGER DEFAULT 0`).run().catch(() => undefined);
  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN agreed_at INTEGER DEFAULT 0`).run().catch(() => undefined);
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    await ensureKakaoTokenTable(env);

    const { results } = await env.DB.prepare(
      'SELECT member_name, kakao_id, nickname, account_name, name_verified, agreed_at, expires_at, refresh_expires_at, updated_at FROM kakao_tokens ORDER BY member_name ASC'
    ).all();

    return successResponse(results);
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;
    const { memberName, token } = await request.json() as any;

    const resolvedMemberName = resolveLoginMemberName(memberName);
    if (!resolvedMemberName) {
      return errorResponse('Unregistered member', 400);
    }

    if (!token?.access_token) {
      return errorResponse('Missing Kakao token', 400);
    }

    if (!token?.name_verified || !token?.account_name) {
      return errorResponse('카카오 실명 확인이 완료된 회원만 저장할 수 있습니다.', 400);
    }

    await ensureKakaoTokenTable(env);

    const existingMember = await env.DB.prepare(
      'SELECT kakao_id FROM kakao_tokens WHERE member_name = ?'
    ).bind(resolvedMemberName).first() as any;

    if (existingMember?.kakao_id && Number(existingMember.kakao_id) !== Number(token.kakao_id || 0)) {
      return errorResponse('이미 다른 카카오 계정으로 연결된 회원입니다.', 409);
    }

    if (token?.kakao_id) {
      const existingOwner = await env.DB.prepare(
        'SELECT member_name FROM kakao_tokens WHERE kakao_id = ? AND member_name != ?'
      ).bind(Number(token.kakao_id), resolvedMemberName).first() as any;

      if (existingOwner?.member_name) {
        return errorResponse('이 카카오 계정은 이미 다른 회원에게 연결되어 있습니다.', 409);
      }
    }

    await env.DB.prepare(`
      INSERT OR REPLACE INTO kakao_tokens (
        member_name,
        access_token,
        refresh_token,
        expires_at,
        refresh_expires_at,
        kakao_id,
        nickname,
        account_name,
        name_verified,
        agreed_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      resolvedMemberName,
      String(token.access_token),
      String(token.refresh_token || ''),
      Number(token.expires_at || 0),
      Number(token.refresh_expires_at || 0),
      Number(token.kakao_id || 0),
      String(token.nickname || ''),
      String(token.account_name || ''),
      Number(token.name_verified ? 1 : 0),
      Number(token.agreed_at || Date.now()),
      Date.now()
    ).run();

    return successResponse({ success: true, memberName: resolvedMemberName });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
