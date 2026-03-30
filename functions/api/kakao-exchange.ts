import { errorResponse, successResponse, type Env as BaseEnv } from './_utils';
import { normalizeMemberName, resolveLoginMemberName } from '../../services/memberAccess';

interface Env extends BaseEnv {
  KAKAO_REST_API_KEY?: string;
}

const isSameMemberName = (expected: string, actual?: string | null) =>
  Boolean(actual) && normalizeMemberName(expected) === normalizeMemberName(String(actual));

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const { request, env } = context;
    const { code, memberName, redirectUri } = await request.json() as {
      code?: string;
      memberName?: string;
      redirectUri?: string;
    };

    const resolvedMemberName = resolveLoginMemberName(memberName);
    if (!resolvedMemberName) {
      return errorResponse('현재 회원 명단에 없는 이름입니다.', 400);
    }

    if (!code || !redirectUri) {
      return errorResponse('카카오 인가 코드가 없습니다.', 400);
    }

    if (!env.KAKAO_REST_API_KEY) {
      return errorResponse('KAKAO_REST_API_KEY가 설정되지 않았습니다.', 500);
    }

    const requestOrigin = new URL(request.url).origin;
    const callbackOrigin = new URL(redirectUri).origin;
    if (requestOrigin !== callbackOrigin) {
      return errorResponse('잘못된 redirectUri 입니다.', 400);
    }

    const tokenResponse = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: env.KAKAO_REST_API_KEY,
        redirect_uri: redirectUri,
        code,
      }),
    });

    if (!tokenResponse.ok) {
      const details = await tokenResponse.text();
      return errorResponse(`카카오 토큰 교환 실패: ${details}`, 401);
    }

    const tokenData = await tokenResponse.json() as any;
    const userResponse = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    if (!userResponse.ok) {
      const details = await userResponse.text();
      return errorResponse(`카카오 사용자 조회 실패: ${details}`, 401);
    }

    const userInfo = await userResponse.json() as any;
    const accountName = String(userInfo?.kakao_account?.name || '').trim();

    if (!accountName) {
      return errorResponse('카카오 계정의 이름 동의 정보가 없습니다. 카카오 디벨로퍼스에서 이름 동의항목을 활성화하고 다시 인증해주세요.', 403);
    }

    if (!isSameMemberName(resolvedMemberName, accountName)) {
      return errorResponse(`입력한 회원 이름(${resolvedMemberName})과 카카오 실명(${accountName})이 일치하지 않습니다.`, 403);
    }

    return successResponse({
      memberName: resolvedMemberName,
      token: {
        access_token: String(tokenData.access_token || ''),
        refresh_token: String(tokenData.refresh_token || ''),
        expires_at: Date.now() + (Number(tokenData.expires_in || 0) * 1000),
        refresh_expires_at: tokenData.refresh_token_expires_in
          ? Date.now() + (Number(tokenData.refresh_token_expires_in) * 1000)
          : Date.now() + (60 * 24 * 60 * 60 * 1000),
        kakao_id: Number(userInfo?.id || 0),
        nickname: String(userInfo?.kakao_account?.profile?.nickname || ''),
        account_name: accountName,
        name_verified: true,
        agreed_at: Date.now(),
      },
    });
  } catch (error: any) {
    return errorResponse(error.message || '카카오 인증 처리 중 오류가 발생했습니다.');
  }
};
