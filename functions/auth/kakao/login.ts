import {
  clearOauthStateCookie,
  newOauthState,
  oauthStateCookie,
  type SessionEnv,
} from '../../api/_session';

interface Env extends SessionEnv {
  PUBLIC_ORIGIN?: string;
  /** name 동의항목이 승인된 경우 'name' 등을 지정 */
  KAKAO_SCOPES?: string;
}

const safeNext = (value: string | null) => {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const origin = env.PUBLIC_ORIGIN || url.origin;

  if (!env.KAKAO_REST_API_KEY) {
    return Response.redirect(`${origin}/?auth=error&code=kakao_unconfigured`, 302);
  }

  const state = newOauthState();
  const next = safeNext(url.searchParams.get('next'));

  const authorize = new URL('https://kauth.kakao.com/oauth/authorize');
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('client_id', env.KAKAO_REST_API_KEY);
  authorize.searchParams.set('redirect_uri', `${origin}/auth/kakao/callback`);
  authorize.searchParams.set('state', state);
  if (env.KAKAO_SCOPES?.trim()) authorize.searchParams.set('scope', env.KAKAO_SCOPES.trim());

  const headers = new Headers({ Location: authorize.toString(), 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', oauthStateCookie(state));
  headers.append('Set-Cookie', `jot_oauth_next=${encodeURIComponent(next)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  return new Response(null, { status: 302, headers });
};

// state 쿠키 정리용 (사용자가 뒤로가기 등으로 재진입할 때)
export const onRequestDelete: PagesFunction<Env> = async () => {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', clearOauthStateCookie());
  return new Response(null, { status: 204, headers });
};
