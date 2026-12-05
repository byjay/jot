import { fail, ok, rateLimit, clientIp, readJson, type AppEnv } from '../_guard';
import { createSessionToken, isAdminName, sessionCookie, SESSION_TTL_SECONDS } from '../_session';

const enc = new TextEncoder();

const timingSafe = (a: string, b: string) => {
  const left = enc.encode(a);
  const right = enc.encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD) return fail('관리자 비밀번호가 설정되지 않았습니다.', 503);
  if (!env.SESSION_SECRET) return fail('세션 키가 설정되지 않았습니다.', 503);

  const ip = clientIp(request);
  const limit = await rateLimit(env, `admin-login:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) return fail('시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.', 429);

  let body: { password?: string };
  try {
    body = await readJson<{ password?: string }>(request);
  } catch {
    return fail('요청 형식이 올바르지 않습니다.', 400);
  }

  const password = String(body.password || '');
  if (!password) return fail('비밀번호를 입력해 주세요.', 400);

  if (!timingSafe(password, env.ADMIN_PASSWORD)) {
    return fail('비밀번호가 일치하지 않습니다.', 401);
  }

  const memberName = env.ADMIN_NAME || '김봉정';
  if (!isAdminName(memberName)) return fail('관리자 계정 설정이 올바르지 않습니다.', 500);

  const now = Math.floor(Date.now() / 1000);
  const token = await createSessionToken(env.SESSION_SECRET, {
    m: memberName,
    k: 0,
    r: 'admin',
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  });

  try {
    await env.DB.prepare('INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)')
      .bind(memberName, 'LOGIN_PASSWORD', JSON.stringify({ ip }), Date.now())
      .run();
  } catch {
    /* noop */
  }

  return ok(
    {
      authenticated: true,
      memberName,
      role: 'admin',
      kakaoId: 0,
      expiresAt: (now + SESSION_TTL_SECONDS) * 1000,
    },
    200,
    { 'Set-Cookie': sessionCookie(token) }
  );
};

export const onRequestGet: PagesFunction<AppEnv> = async () => fail('POST로 요청해 주세요.', 405);
