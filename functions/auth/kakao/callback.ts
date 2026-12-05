import {
  clearOauthStateCookie,
  createSessionToken,
  isAdminName,
  readCookie,
  sessionCookie,
  SESSION_TTL_SECONDS,
  type SessionEnv,
} from '../../api/_session';
import { clearPendingCookie, createPendingToken, pendingCookie } from '../../api/_kakao';

interface Env extends SessionEnv {
  PUBLIC_ORIGIN?: string;
  DB: D1Database;
}

const normalizeName = (value: unknown) => String(value ?? '').replace(/\s+/g, '').trim();

const redirect = (origin: string, path: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: `${origin}${path}`, 'Cache-Control': 'no-store' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
};

const fail = (origin: string, code: string, detail?: string) =>
  redirect(origin, `/?auth=error&code=${encodeURIComponent(code)}${detail ? `&detail=${encodeURIComponent(detail.slice(0, 160))}` : ''}`, [
    clearOauthStateCookie(),
  ]);

const findMember = async (env: Env, realName: string) => {
  if (!realName) return null;
  try {
    const { results } = await env.DB.prepare('SELECT name FROM members WHERE active = 1').all<{ name: string }>();
    return (results || []).find((row) => normalizeName(row.name) === normalizeName(realName))?.name ?? null;
  } catch {
    return null;
  }
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const origin = env.PUBLIC_ORIGIN || url.origin;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const kakaoError = url.searchParams.get('error');

  if (kakaoError) return fail(origin, kakaoError, url.searchParams.get('error_description') || undefined);

  const expectedState = readCookie(request, 'jot_oauth_state');
  if (!code || !state || !expectedState || state !== expectedState) return fail(origin, 'invalid_state');
  if (!env.KAKAO_REST_API_KEY) return fail(origin, 'kakao_unconfigured');
  if (!env.SESSION_SECRET) return fail(origin, 'session_unconfigured');

  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.KAKAO_REST_API_KEY,
      redirect_uri: `${origin}/auth/kakao/callback`,
      code,
    });
    if (env.KAKAO_CLIENT_SECRET) body.set('client_secret', env.KAKAO_CLIENT_SECRET);

    const tokenResponse = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body,
    });
    if (!tokenResponse.ok) return fail(origin, 'token_exchange_failed', await tokenResponse.text());
    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenData.access_token) return fail(origin, 'token_missing');

    const userResponse = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userResponse.ok) return fail(origin, 'user_fetch_failed', await userResponse.text());
    const user = (await userResponse.json()) as {
      id?: number;
      kakao_account?: { name?: string; profile?: { nickname?: string } };
      properties?: { nickname?: string };
    };

    const realName = String(user.kakao_account?.name || '').trim();
    const nickname = String(user.kakao_account?.profile?.nickname || user.properties?.nickname || '').trim();
    if (!realName) return fail(origin, 'name_required');

    const memberName = await findMember(env, realName);
    const cookies: string[] = [clearOauthStateCookie()];

    if (!memberName) {
      // 카카오 인증은 됐지만 명부에 없음 → 10분간 실명 연결 대기(이름만으로 세션을 만들지 않는다)
      const pending = await createPendingToken(env.SESSION_SECRET, {
        k: Number(user.id || 0),
        nick: nickname,
        name: realName,
        exp: Math.floor(Date.now() / 1000) + 600,
      });
      cookies.push(pendingCookie(pending));
      return redirect(origin, '/?auth=link', cookies);
    }

    const now = Math.floor(Date.now() / 1000);
    const token = await createSessionToken(env.SESSION_SECRET, {
      m: memberName,
      k: Number(user.id || 0),
      r: isAdminName(memberName) ? 'admin' : 'member',
      iat: now,
      exp: now + SESSION_TTL_SECONDS,
    });

    try {
      await env.DB.prepare('INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)')
        .bind(memberName, 'LOGIN_KAKAO', JSON.stringify({ kakao_id: Number(user.id || 0) }), Date.now())
        .run();
    } catch {
      /* noop */
    }

    return redirect(origin, '/?auth=ok', [sessionCookie(token), ...cookies, clearPendingCookie()]);
  } catch (error) {
    return fail(origin, 'callback_error', (error as Error)?.message);
  }
};
