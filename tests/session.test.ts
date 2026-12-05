import {
  createSessionToken,
  verifySessionToken,
  readCookie,
  sessionCookie,
  isAdminName,
  SESSION_COOKIE,
} from '../functions/api/_session';

const secret = 'x'.repeat(48);
const now = Math.floor(Date.now() / 1000);

const assert = (cond: unknown, message: string) => {
  if (!cond) throw new Error(`FAIL: ${message}`);
  console.log(`ok - ${message}`);
};

const run = async () => {
  const token = await createSessionToken(secret, { m: '김봉철', k: 123456, r: 'member', iat: now, exp: now + 3600 });
  const payload = await verifySessionToken(secret, token);
  assert(payload?.m === '김봉철' && payload?.k === 123456 && payload?.r === 'member', '정상 토큰 검증');

  const [v, body, sig] = token.split('.');
  const tampered = `${v}.${body.slice(0, -2)}AA.${sig}`;
  assert((await verifySessionToken(secret, tampered)) === null, '변조된 payload 거부');

  assert((await verifySessionToken('y'.repeat(48), token)) === null, '다른 비밀키 거부');

  const expired = await createSessionToken(secret, { m: '김봉정', k: 1, r: 'admin', iat: now - 7200, exp: now - 60 });
  assert((await verifySessionToken(secret, expired)) === null, '만료 토큰 거부');

  assert((await verifySessionToken(secret, 'v1.abc')) === null, '형식 오류 거부');
  assert((await verifySessionToken(undefined as any, token)) === null, '비밀키 미설정 시 닫힘');

  const request = new Request('https://jot.codeb.app/', { headers: { Cookie: `a=1; ${SESSION_COOKIE}=${encodeURIComponent(token)}` } });
  assert(readCookie(request, SESSION_COOKIE) === token, '쿠키 파싱');
  assert(sessionCookie(token).includes('HttpOnly') && sessionCookie(token).includes('Secure') && sessionCookie(token).includes('SameSite=Lax'), '세션 쿠키 속성');

  assert(isAdminName('김봉정') && isAdminName(' 김 봉 정 ') && !isAdminName('김봉철'), '관리자 판별');
  console.log('\nall session tests passed');
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
