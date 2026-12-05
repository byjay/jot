import { fail, ok, clientIp, rateLimit, readJson, type AppEnv } from '../_guard';
import { clearPendingCookie, verifyPendingToken, PENDING_COOKIE } from '../_kakao';
import { createSessionToken, isAdminName, readCookie, sessionCookie, SESSION_TTL_SECONDS } from '../_session';

const normalize = (value: unknown) => String(value ?? '').replace(/\s+/g, '').trim();

/**
 * 카카오 인증 후 명부 연결.
 * 안전상 카카오가 확인한 실명과 입력한 이름이 같아야 하며,
 * 명부에 없으면 세션을 만들지 않는다(타인 실명 도용 방지).
 */
export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  if (!env.SESSION_SECRET) return fail('세션 키가 설정되지 않았습니다.', 503);
  const ip = clientIp(request);
  const limit = await rateLimit(env, `link:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return fail('시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.', 429);

  const pendingToken = readCookie(request, PENDING_COOKIE);
  const pending = await verifyPendingToken(env.SESSION_SECRET, pendingToken);
  if (!pending) return fail('카카오 인증이 만료되었습니다. 다시 로그인해 주세요.', 401);

  const body = await readJson<{ name?: string }>(request).catch(() => ({}) as { name?: string });
  const input = normalize(body.name);
  if (!input) return fail('실명을 입력해 주세요.', 400);
  if (input !== normalize(pending.name)) return fail('카카오에서 확인된 실명과 일치하지 않습니다.', 403);

  let memberName: string | null = null;
  try {
    const { results } = await env.DB.prepare('SELECT name FROM members WHERE active = 1').all<{ name: string }>();
    memberName = (results || []).find((row) => normalize(row.name) === input)?.name ?? null;
  } catch {
    return fail('회원 명부를 확인하지 못했습니다.', 500);
  }
  if (!memberName) return fail('사이좋계 정회원 명부에 없습니다. 총무에게 회원 등록을 요청해 주세요.', 403);

  const now = Math.floor(Date.now() / 1000);
  const token = await createSessionToken(env.SESSION_SECRET, {
    m: memberName,
    k: pending.k,
    r: isAdminName(memberName) ? 'admin' : 'member',
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  });

  try {
    await env.DB.prepare('INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)')
      .bind(memberName, 'LOGIN_KAKAO_LINK', JSON.stringify({ kakao_id: pending.k, ip }), Date.now())
      .run();
  } catch {
    /* noop */
  }

  return ok(
    { authenticated: true, memberName, role: isAdminName(memberName) ? 'admin' : 'member', kakaoId: pending.k, expiresAt: (now + SESSION_TTL_SECONDS) * 1000 },
    200,
    { 'Set-Cookie': `${sessionCookie(token).split('; ')[0]}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}` }
  );
};
