import { errorResponse, successResponse, type Env as BaseEnv } from './_utils';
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
      updated_at INTEGER NOT NULL
    )
  `).run();
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const { env, request } = context;
    const { memberName, refresh_token } = await request.json() as any;

    const resolvedMemberName = resolveLoginMemberName(memberName);
    if (!resolvedMemberName) {
      return errorResponse('Unregistered member', 400);
    }

    if (!refresh_token) {
      return errorResponse('Missing refresh_token', 400);
    }

    if (!env.KAKAO_REST_API_KEY) {
      return errorResponse('KAKAO_REST_API_KEY not configured');
    }

    await ensureKakaoTokenTable(env);

    const tokenResponse = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: env.KAKAO_REST_API_KEY,
        refresh_token: String(refresh_token)
      })
    });

    if (!tokenResponse.ok) {
      const details = await tokenResponse.text();
      return errorResponse(`Kakao refresh failed: ${details}`, 401);
    }

    const tokenData = await tokenResponse.json() as any;
    const existing = await env.DB.prepare(
      'SELECT kakao_id, nickname FROM kakao_tokens WHERE member_name = ?'
    ).bind(resolvedMemberName).first() as any;

    const refreshedToken = {
      access_token: String(tokenData.access_token),
      refresh_token: String(tokenData.refresh_token || refresh_token),
      expires_at: Date.now() + (Number(tokenData.expires_in || 0) * 1000),
      refresh_expires_at: tokenData.refresh_token_expires_in
        ? Date.now() + (Number(tokenData.refresh_token_expires_in) * 1000)
        : Date.now() + (60 * 24 * 60 * 60 * 1000),
      kakao_id: Number(existing?.kakao_id || 0),
      nickname: String(existing?.nickname || '')
    };

    await env.DB.prepare(`
      INSERT OR REPLACE INTO kakao_tokens (
        member_name,
        access_token,
        refresh_token,
        expires_at,
        refresh_expires_at,
        kakao_id,
        nickname,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      resolvedMemberName,
      refreshedToken.access_token,
      refreshedToken.refresh_token,
      refreshedToken.expires_at,
      refreshedToken.refresh_expires_at,
      refreshedToken.kakao_id,
      refreshedToken.nickname,
      Date.now()
    ).run();

    return successResponse(refreshedToken);
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
