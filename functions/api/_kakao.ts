// 카카오 인증 대기(실명 연결 전) 토큰 — 10분짜리 서명 쿠키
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

const sign = async (secret: string, data: string) => {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
};

const equal = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

export interface PendingKakao {
  k: number;
  nick: string;
  name: string;
  exp: number;
}

export const PENDING_COOKIE = 'jot_pending_kakao';

export const createPendingToken = async (secret: string, payload: PendingKakao) => {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await sign(secret, body);
  return `${body}.${b64url(sig)}`;
};

export const verifyPendingToken = async (secret: string, token?: string | null): Promise<PendingKakao | null> => {
  if (!secret || !token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = await sign(secret, body);
  if (!equal(expected, fromB64url(sig))) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as PendingKakao;
    if (!payload?.exp || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
};

export const pendingCookie = (token: string) =>
  `${PENDING_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`;

export const clearPendingCookie = () => `${PENDING_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
