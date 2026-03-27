export interface KakaoToken {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  refresh_expires_at: number;
  kakao_id: number;
  nickname?: string;
}

declare global {
  interface Window {
    Kakao?: any;
  }
}

const DEFAULT_REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;
const DEFAULT_KAKAO_JS_KEY = 'aebce0e0c388398aae84518367ee1310';

const getKakaoSdk = () => window.Kakao;

const getKakaoJsKey = (jsKeyOverride?: string) =>
  jsKeyOverride?.trim() || import.meta.env.VITE_KAKAO_JS_KEY?.trim() || DEFAULT_KAKAO_JS_KEY;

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

export const kakaoLogin = (scope = 'profile_nickname,talk_message'): Promise<KakaoToken> =>
  new Promise((resolve, reject) => {
    const Kakao = getKakaoSdk();

    if (!Kakao || !Kakao.isInitialized()) {
      reject(new Error('카카오 로그인 준비가 아직 완료되지 않았습니다.'));
      return;
    }

    Kakao.Auth.login({
      scope,
      success: async (authObj: any) => {
        try {
          const userInfo = await new Promise<any>((resolveUser, rejectUser) => {
            Kakao.API.request({
              url: '/v2/user/me',
              success: resolveUser,
              fail: rejectUser,
            });
          });

          resolve({
            access_token: String(authObj.access_token || ''),
            refresh_token: String(authObj.refresh_token || ''),
            expires_at: Date.now() + (Number(authObj.expires_in || 0) * 1000),
            refresh_expires_at: Date.now() + ((Number(authObj.refresh_token_expires_in || 0) * 1000) || DEFAULT_REFRESH_TOKEN_TTL_MS),
            kakao_id: Number(userInfo?.id || 0),
            nickname: String(userInfo?.kakao_account?.profile?.nickname || ''),
          });
        } catch (error) {
          reject(error);
        }
      },
      fail: (error: any) => {
        reject(error instanceof Error ? error : new Error('카카오 인증이 취소되었습니다.'));
      },
    });
  });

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
