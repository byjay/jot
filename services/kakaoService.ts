export interface KakaoToken {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  refresh_expires_at: number;
  kakao_id: number;
  nickname?: string;
  account_name?: string;
  name_verified?: boolean;
  agreed_at?: number;
}

interface KakaoExchangeResponse {
  memberName: string;
  token: KakaoToken;
}

declare global {
  interface Window {
    Kakao?: any;
  }
}

const DEFAULT_REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;
const DEFAULT_KAKAO_JS_KEY = 'aebce0e0c388398aae84518367ee1310';
const PENDING_KAKAO_MEMBER_KEY = 'jot_pending_kakao_member';
const STABLE_PAGES_ORIGIN = 'https://jot-8pj.pages.dev';
const STABLE_PRODUCTION_ORIGIN = 'https://jot.blogreet.com';
const KAKAO_CALLBACK_PATH = '/auth/kakao/callback';

const getKakaoSdk = () => window.Kakao;

const getKakaoJsKey = (jsKeyOverride?: string) =>
  jsKeyOverride?.trim() || import.meta.env.VITE_KAKAO_JS_KEY?.trim() || DEFAULT_KAKAO_JS_KEY;

export const getKakaoRedirectUri = () => {
  const { origin, hostname } = window.location;

  if (hostname === 'jot.blogreet.com') {
    return `${STABLE_PRODUCTION_ORIGIN}${KAKAO_CALLBACK_PATH}`;
  }

  if (/\.jot-8pj\.pages\.dev$/i.test(hostname) && hostname !== 'jot-8pj.pages.dev') {
    return `${STABLE_PAGES_ORIGIN}${KAKAO_CALLBACK_PATH}`;
  }

  return `${origin}${KAKAO_CALLBACK_PATH}`;
};

export const initKakaoSDK = (jsKeyOverride?: string) => {
  const Kakao = getKakaoSdk();
  const jsKey = getKakaoJsKey(jsKeyOverride);

  if (!jsKey || !Kakao) {
    return false;
  }

  if (!Kakao.isInitialized()) {
    Kakao.init(jsKey);
  }

  return Kakao.isInitialized();
};

export const getPendingKakaoMemberName = () => sessionStorage.getItem(PENDING_KAKAO_MEMBER_KEY);

export const clearPendingKakaoMemberName = () => {
  sessionStorage.removeItem(PENDING_KAKAO_MEMBER_KEY);
};

export const startKakaoLogin = (
  memberName: string,
  options?: {
    scope?: string;
    loginHint?: string;
  }
) => {
  const Kakao = getKakaoSdk();

  if (!Kakao || !Kakao.isInitialized()) {
    throw new Error('카카오 로그인 준비가 아직 완료되지 않았습니다.');
  }

  if (typeof Kakao.Auth?.authorize !== 'function') {
    throw new Error('카카오 인증 창을 열 수 없습니다. SDK 설정을 확인해주세요.');
  }

  sessionStorage.setItem(PENDING_KAKAO_MEMBER_KEY, memberName);

  const authorizeOptions: Record<string, string> = {
    redirectUri: getKakaoRedirectUri(),
    state: memberName,
    prompt: 'login',
  };

  if (options?.scope?.trim()) {
    authorizeOptions.scope = options.scope.trim();
  }

  if (options?.loginHint?.trim()) {
    authorizeOptions.login_hint = options.loginHint.trim();
  }

  Kakao.Auth.authorize(authorizeOptions);
};

export const readKakaoCallbackParams = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    code: params.get('code'),
    state: params.get('state'),
    error: params.get('error'),
    errorDescription: params.get('error_description'),
  };
};

export const clearKakaoCallbackParams = () => {
  const nextUrl = `${window.location.origin}/${window.location.hash}`;
  window.history.replaceState({}, document.title, nextUrl);
};

export const exchangeKakaoCode = async (code: string, memberName: string, redirectUri = getKakaoRedirectUri()) => {
  const response = await fetch('/api/kakao-exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, memberName, redirectUri }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    memberName?: string;
    token?: KakaoToken;
  };

  if (!response.ok || !payload.token || !payload.memberName) {
    throw new Error(payload.error || '카카오 인증 정보를 가져오지 못했습니다.');
  }

  return payload as KakaoExchangeResponse;
};

export const setKakaoAccessToken = (accessToken: string) => {
  const Kakao = getKakaoSdk();
  if (Kakao?.Auth?.setAccessToken) {
    Kakao.Auth.setAccessToken(accessToken);
  }
};

export const kakaoLogout = (): Promise<void> =>
  new Promise((resolve) => {
    const Kakao = getKakaoSdk();

    if (Kakao?.Auth?.getAccessToken()) {
      Kakao.Auth.logout(() => resolve());
      return;
    }

    resolve();
  });

export const saveKakaoToken = async (memberName: string, token: KakaoToken) => {
  const response = await fetch('/api/kakao-tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberName, token }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || '카카오 인증 정보를 저장하지 못했습니다.');
  }

  return payload;
};

export const buildKakaoTokenFromResponse = (tokenData: any, userInfo: any): KakaoToken => ({
  access_token: String(tokenData.access_token || ''),
  refresh_token: String(tokenData.refresh_token || ''),
  expires_at: Date.now() + (Number(tokenData.expires_in || 0) * 1000),
  refresh_expires_at:
    Date.now() + ((Number(tokenData.refresh_token_expires_in || 0) * 1000) || DEFAULT_REFRESH_TOKEN_TTL_MS),
  kakao_id: Number(userInfo?.id || 0),
  nickname: String(userInfo?.kakao_account?.profile?.nickname || ''),
  account_name: String(userInfo?.kakao_account?.name || ''),
  name_verified: Boolean(userInfo?.kakao_account?.name),
  agreed_at: Date.now(),
});
