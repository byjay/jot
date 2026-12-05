// 카카오 서버 OAuth 콜백 통합 테스트 (외부 호출은 fetch 스텁)
import { onRequestGet as callback } from '../functions/auth/kakao/callback';
import { onRequestGet as loginStart } from '../functions/auth/kakao/login';
import { onRequestGet as me } from '../functions/api/auth/me';
import { readCookie, SESSION_COOKIE, verifySessionToken } from '../functions/api/_session';

const secret = 's'.repeat(48);
const origin = 'https://jot-staging.pages.dev';

const assert = (cond: unknown, message: string) => {
  if (!cond) throw new Error(`FAIL: ${message}`);
  console.log(`ok - ${message}`);
};

const db = (members: string[]) => ({
  prepare: () => ({
    all: async () => ({ results: members.map((name) => ({ name })) }),
    bind: () => ({ run: async () => ({ success: true }) }),
  }),
});

const env = (members: string[]) => ({
  DB: db(members) as any,
  SESSION_SECRET: secret,
  KAKAO_REST_API_KEY: 'test-rest-key',
  KAKAO_CLIENT_SECRET: 'test-secret',
});

const stubKakao = (user: any, tokenOk = true) => {
  (globalThis as any).fetch = async (input: any) => {
    const url = String(input?.url || input);
    if (url.startsWith('https://kauth.kakao.com/oauth/token')) {
      return tokenOk
        ? new Response(JSON.stringify({ access_token: 'kakao-access', refresh_token: 'r' }), { status: 200 })
        : new Response('invalid_client', { status: 401 });
    }
    if (url.startsWith('https://kapi.kakao.com/v2/user/me')) {
      return new Response(JSON.stringify(user), { status: 200 });
    }
    throw new Error(`unexpected fetch ${url}`);
  };
};

const run = async () => {
  // 1) 로그인 시작: 카카오 authorize 로 302 + state 쿠키
  let res: Response = await (loginStart as any)({
    request: new Request(`${origin}/auth/kakao/login?next=/ledger`),
    env: env(['김봉철']),
  });
  const location = res.headers.get('Location') || '';
  const setCookies = res.headers.get('Set-Cookie') || '';
  assert(res.status === 302 && location.startsWith('https://kauth.kakao.com/oauth/authorize'), 'authorize로 302');
  assert(location.includes('client_id=test-rest-key'), 'REST 키 사용');
  assert(location.includes(encodeURIComponent(`${origin}/auth/kakao/callback`)), 'redirect_uri = 현재 오리진 콜백');
  assert(/jot_oauth_state=[0-9a-f]{32}/.test(setCookies), 'state 쿠키 발급');
  const state = /jot_oauth_state=([0-9a-f]+)/.exec(setCookies)![1];

  // 2) state 불일치 거부
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=wrong`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철']),
  });
  assert(res.status === 302 && (res.headers.get('Location') || '').includes('code=invalid_state'), 'state 불일치 차단');

  // 3) 정상 콜백 → 세션 쿠키
  stubKakao({ id: 777, kakao_account: { name: '김봉철', profile: { nickname: '처리' } } });
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철', '김봉정']),
  });
  const authCookie = res.headers.get('Set-Cookie') || '';
  const session = readCookie(new Request(origin, { headers: { Cookie: authCookie.split(';')[0] } }), SESSION_COOKIE);
  const payload = await verifySessionToken(secret, session);
  assert(res.status === 302 && (res.headers.get('Location') || '').endsWith('/?auth=ok'), '실명 일치 시 /?auth=ok');
  assert(payload?.m === '김봉철' && payload?.r === 'member', '세션에 회원·역할 기록');
  assert(payload?.k === 777, '카카오 회원번호 기록');

  // 4) 세션으로 /api/auth/me
  const meRes: Response = await (me as any)({
    request: new Request(`${origin}/api/auth/me`, { headers: { Cookie: `${SESSION_COOKIE}=${session}` } }),
    env: env(['김봉철']),
  });
  const body = await meRes.json();
  assert(meRes.status === 200 && body.authenticated && body.memberName === '김봉철', '/api/auth/me 세션 반환');

  // 5) 세션 없으면 200 + authenticated:false (데이터는 없음)
  const anon = await (me as any)({ request: new Request(`${origin}/api/auth/me`), env: env(['김봉철']) });
  const anonBody = await anon.json() as any;
  assert(anon.status === 200 && anonBody.authenticated === false && !anonBody.memberName, '무세션 authenticated:false');

  // 6) 관리자 세션
  stubKakao({ id: 888, kakao_account: { name: '김봉정', profile: { nickname: '마스터' } } });
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철', '김봉정']),
  });
  const adminSession = readCookie(new Request(origin, { headers: { Cookie: (res.headers.get('Set-Cookie') || '').split(';')[0] } }), SESSION_COOKIE);
  const adminPayload = await verifySessionToken(secret, adminSession);
  assert(adminPayload?.r === 'admin', '관리자는 role=admin');

  // 7) 이름 미동의 → name_required
  stubKakao({ id: 999, kakao_account: { profile: { nickname: '익명' } } });
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철']),
  });
  assert((res.headers.get('Location') || '').includes('code=name_required'), '이름 미동의 시 입장 거부');

  // 8) 명단에 없는 실명 → not_member
  stubKakao({ id: 1000, kakao_account: { name: '홍길동' } });
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철']),
  });
  const pendingLoc = res.headers.get('Location') || '';
  const pendingCookie = (res.headers.get('Set-Cookie') || '');
  assert(pendingLoc.includes('auth=link') || pendingLoc.includes('code=not_member'), '비회원 카카오 계정은 세션 없이 연결 대기');
  assert(!pendingCookie.includes('jot_session='), '비회원에게 세션 쿠키를 주지 않음');

  // 9) 토큰 교환 실패
  stubKakao({ id: 1 }, false);
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: env(['김봉철']),
  });
  assert((res.headers.get('Location') || '').includes('code=token_exchange_failed'), '토큰 교환 실패 처리');

  // 10) 세션 비밀 미설정 시 닫힘
  const closedEnv = { ...env(['김봉철']), SESSION_SECRET: undefined } as any;
  stubKakao({ id: 777, kakao_account: { name: '김봉철' } });
  res = await (callback as any)({
    request: new Request(`${origin}/auth/kakao/callback?code=abc&state=${state}`, { headers: { Cookie: `jot_oauth_state=${state}` } }),
    env: closedEnv,
  });
  assert((res.headers.get('Location') || '').includes('code=session_unconfigured'), '비밀 미설정 시 fail-closed');

  console.log('\nall kakao callback tests passed');
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
