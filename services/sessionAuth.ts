// 서버 세션 기반 인증 클라이언트.
// - 로그인은 /auth/kakao/login 으로 이동해 카카오 동의 화면을 실제로 거친다.
// - 앱은 이름/로컬스토리지가 아니라 /api/auth/me 응답만 신뢰한다.

export interface SessionUser {
  memberName: string;
  role: 'admin' | 'member';
  kakaoId: number;
  expiresAt: number;
}

export const startKakaoLogin = (next?: string) => {
  const target = next && next.startsWith('/') ? next : window.location.pathname + window.location.search;
  window.location.assign(`/auth/kakao/login?next=${encodeURIComponent(target)}`);
};

export const fetchSession = async (): Promise<SessionUser | null> => {
  try {
    const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      authenticated?: boolean;
      memberName?: string;
      role?: 'admin' | 'member';
      kakaoId?: number;
      expiresAt?: number;
    };
    if (!data.authenticated || !data.memberName) return null;
    return {
      memberName: data.memberName,
      role: data.role === 'admin' ? 'admin' : 'member',
      kakaoId: Number(data.kakaoId || 0),
      expiresAt: Number(data.expiresAt || 0),
    };
  } catch {
    return null;
  }
};

export const logoutSession = async () => {
  try {
    await fetch('/api/auth/me', { method: 'DELETE', credentials: 'same-origin' });
  } catch {
    /* noop */
  }
  sessionStorage.removeItem('memberName');
  sessionStorage.removeItem('jot_pending_kakao_member');
  localStorage.removeItem('jot_remembered_member');
};

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  name_required: '카카오 계정에서 실명 제공에 동의해야 입장할 수 있습니다.',
  not_member: '사이좋계 정회원 명단에 없는 카카오 계정입니다.',
  invalid_state: '로그인 요청이 만료되었습니다. 다시 시도해주세요.',
  token_exchange_failed: '카카오 인증 처리에 실패했습니다. 잠시 후 다시 시도해주세요.',
  user_fetch_failed: '카카오 계정 정보를 가져오지 못했습니다.',
  kakao_unconfigured: '카카오 로그인 설정이 아직 완료되지 않았습니다.',
  session_unconfigured: '세션 설정이 아직 완료되지 않았습니다.',
};

/** 콜백 후 돌아온 URL의 ?auth= 결과를 읽고 주소창을 정리한다. */
export const consumeAuthResult = () => {
  const params = new URLSearchParams(window.location.search);
  const auth = params.get('auth');
  if (!auth) return null;
  const code = params.get('code') || '';
  params.delete('auth');
  params.delete('code');
  params.delete('detail');
  const query = params.toString();
  window.history.replaceState({}, document.title, `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  if (auth === 'ok') return { ok: true as const, message: '' };
  return { ok: false as const, message: AUTH_ERROR_MESSAGES[code] || '카카오 로그인에 실패했습니다.' };
};
