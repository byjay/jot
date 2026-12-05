import {
  clearSessionCookie,
  getSession,
  jsonResponse,
  type SessionEnv,
} from '../_session';

/**
 * 현재 세션 정보.
 * 로그인 화면에서 호출되므로 미인증은 401 대신 200 + authenticated:false 로 답한다.
 * (브라우저 콘솔에 401 네트워크 오류를 남기지 않으면서, 데이터는 절대 내려주지 않는다.)
 */
export const onRequestGet: PagesFunction<SessionEnv> = async ({ request, env }) => {
  const session = await getSession(request, env);
  if (!session) {
    return jsonResponse({ authenticated: false }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  return jsonResponse(
    {
      authenticated: true,
      memberName: session.m,
      role: session.r,
      kakaoId: session.k,
      expiresAt: session.exp * 1000,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
};

/** 로그아웃: 세션 쿠키 제거. */
export const onRequestDelete: PagesFunction<SessionEnv> = async () => {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', clearSessionCookie());
  return new Response(null, { status: 204, headers });
};
