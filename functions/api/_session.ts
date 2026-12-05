// 세션·권한 공통 모듈 (Pages Functions)
// HMAC-SHA256 서명 쿠키. 클라이언트가 이름만 넣어 만드는 값이 아니라
// /auth/kakao/callback 에서 카카오 실명 확인을 통과한 뒤 서버가 발급한다.

export interface SessionEnv {
  DB: D1Database;
  SESSION_SECRET?: string;
  KAKAO_REST_API_KEY?: string;
  KAKAO_CLIENT_SECRET?: string;
}

export const SESSION_COOKIE = 'jot_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export interface SessionPayload {
  /** 회원 실명 */
  m: string;
  /** 카카오 회원번호 */
  k: number;
  /** admin | member */
  r: 'admin' | 'member';
  iat: number;
  exp: number;
}

const enc = new TextEncoder();

const b64url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64url = (value: string) => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};

const randomHex = (bytes = 16) => {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
};

const hmacKey = async (secret: string) =>
  crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

const sign = async (secret: string, data: string) => {
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return new Uint8Array(sig);
};

const timingSafeEqual = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

export const isAdminName = (name: string) => name.replace(/\s+/g, '') === '김봉정';

export const createSessionToken = async (secret: string, payload: SessionPayload) => {
  if (!secret) throw new Error('SESSION_SECRET is not configured');
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await sign(secret, body);
  return `v1.${body}.${b64url(sig)}`;
};

export const verifySessionToken = async (secret: string, token?: string | null): Promise<SessionPayload | null> => {
  if (!secret || !token) return null;
  const [version, body, sig] = token.split('.');
  if (version !== 'v1' || !body || !sig) return null;

  const expected = await sign(secret, body);
  if (!timingSafeEqual(expected, fromB64url(sig))) return null;

  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SessionPayload;
    if (!payload?.m || !payload?.exp) return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
};

export const readCookie = (request: Request, name: string) => {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
};

const cookieAttrs = (maxAge: number) =>
  `Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export const sessionCookie = (token: string) => `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(SESSION_TTL_SECONDS)}`;

export const clearSessionCookie = () => `${SESSION_COOKIE}=; ${cookieAttrs(0)}`;

export const oauthStateCookie = (state: string) => `jot_oauth_state=${state}; ${cookieAttrs(600)}`;

export const clearOauthStateCookie = () => `jot_oauth_state=; ${cookieAttrs(0)}`;

export const newOauthState = () => randomHex(16);

/** 요청에서 세션을 읽는다. SESSION_SECRET 이 없으면 null(닫힌 상태). */
export const getSession = async (request: Request, env: SessionEnv): Promise<SessionPayload | null> => {
  if (!env.SESSION_SECRET) return null;
  return verifySessionToken(env.SESSION_SECRET, readCookie(request, SESSION_COOKIE));
};

export const jsonResponse = (data: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(data), {
    status: init.status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(init.headers || {}) },
  });

export const unauthorized = (message = '로그인이 필요합니다.') => jsonResponse({ error: message }, { status: 401 });

/**
 * 회원 세션을 요구한다. 세션이 없으면 Response(401)를 돌려주므로
 * 호출부는 `const auth = await requireSession(...); if (auth instanceof Response) return auth;` 형태로 쓴다.
 */
export const requireSession = async (request: Request, env: SessionEnv): Promise<SessionPayload | Response> => {
  if (!env.SESSION_SECRET) {
    return jsonResponse({ error: '세션 비밀이 설정되지 않았습니다.' }, { status: 503 });
  }
  const session = await getSession(request, env);
  if (!session) return unauthorized();
  return session;
};

export const requireAdminSession = async (request: Request, env: SessionEnv): Promise<SessionPayload | Response> => {
  const session = await requireSession(request, env);
  if (session instanceof Response) return session;
  if (session.r !== 'admin') return jsonResponse({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  return session;
};

/** 쓰기 요청의 교차 사이트 호출 차단(SameSite=Lax 보완). */
export const isSameOrigin = (request: Request) => {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // 네이티브 앱/서버 간 호출
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
};
